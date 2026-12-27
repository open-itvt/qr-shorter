import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getBaseUrl } from "@/lib/base-url";
import { checkRateLimit, normalizeUrl } from "@/lib/shorten-request";
import { storage, cleanupExpiredLinksLazy } from "@/lib/storage";
import { createHash } from "node:crypto";

function getClientIdentifier(headerStore: Headers): string {
  const forwardedFor = headerStore.get("x-forwarded-for");
  const userAgent = headerStore.get("user-agent") || "";
  const ip = forwardedFor?.split(",")[0]?.trim() || "unknown";
  const userAgentHash = createHash("sha256").update(userAgent).digest("hex").slice(0, 8);
  return `${ip}:${userAgentHash}`;
}

/** Browsers add these headers themselves, so other sites cannot use the form's endpoint. */
function isFromThisSite(headerStore: Headers): boolean {
  const fetchSite = headerStore.get("sec-fetch-site");
  if (fetchSite) return fetchSite === "same-origin";

  const origin = headerStore.get("origin");
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host");
  return origin !== null && URL.canParse(origin) && new URL(origin).host === host;
}

/** Called when a visitor starts using the form, so the server is already running when they submit it. */
export async function GET(request: Request) {
  if (!isFromThisSite(request.headers)) {
    return new Response(null, { status: 403 });
  }

  await storage.warmUp?.().catch((error) => console.error("Warm-up failed:", error));
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  try {
    const headerStore = await headers();
    if (!isFromThisSite(headerStore)) {
      return NextResponse.json(
        { error: "This endpoint only serves the website. Use /api/links instead. See /llms.txt." },
        { status: 403 },
      );
    }

    const clientId = getClientIdentifier(headerStore);
    const rateLimitCheck = await checkRateLimit(clientId);

    if (!rateLimitCheck.allowed) {
      return NextResponse.json(
        {
          error: `Error: Przekroczono limit. Spróbuj ponownie za ${rateLimitCheck.waitSeconds} sekund.`,
          retryAfter: rateLimitCheck.waitSeconds,
        },
        { status: 429 },
      );
    }

    const body = await request.json();
    const url = normalizeUrl(body?.url);
    const customCode = typeof body?.customCode === "string" ? body.customCode : undefined;
    const expiresAt = typeof body?.expiresAt === "string" ? body.expiresAt : undefined;
    const message = typeof body?.message === "string" && body.message.trim().length > 0 ? body.message.trim() : null;
    const created = await storage.createShortLink(url, { code: customCode, expiresAt, message });
    const baseUrl = await getBaseUrl();

    cleanupExpiredLinksLazy().catch((err) => console.error("Cleanup failed:", err));

    return NextResponse.json(
      {
        code: created.code,
        publicId: created.publicId,
        url: created.url,
        shortUrl: `${baseUrl}/${created.code}`,
        qrUrl: `${baseUrl}/api/qr/${created.code}`,
        statsUrl: `${baseUrl}/stats/${created.publicId}`,
        expiresAt: created.expiresAt,
        message: created.message,
        stats: {
          publicId: created.publicId,
          url: created.url,
          createdAt: created.createdAt,
          lastAccessedAt: created.lastAccessedAt,
          totalClicks: created.totalClicks,
          qrScans: created.qrScans,
          expiresAt: created.expiresAt,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Nie udało się skrócić URL." },
      { status: 400 },
    );
  }
}
