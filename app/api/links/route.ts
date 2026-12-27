import { NextResponse } from "next/server";
import { API_CODE_PREFIX, MAX_API_CODE_LENGTH, MIN_API_CODE_LENGTH } from "@/lib/api-code";
import { getBaseUrl } from "@/lib/base-url";
import { checkRateLimit, normalizeUrl } from "@/lib/shorten-request";
import { cleanupExpiredLinksLazy, storage } from "@/lib/storage";

const MAX_URL_LENGTH = 2048;
const MAX_MESSAGE_LENGTH = 500;

const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Access-Control-Expose-Headers": "Retry-After, Server-Timing",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};

type LinkInput = Record<string, unknown>;

class InputError extends Error {}

function parseUrl(value: unknown): string {
  let url: string;
  try {
    url = normalizeUrl(value);
  } catch (error) {
    throw new InputError(error instanceof Error ? error.message : "Invalid URL.");
  }
  if (url.length > MAX_URL_LENGTH) {
    throw new InputError(`url can have up to ${MAX_URL_LENGTH} characters.`);
  }
  return url;
}

function parseLength(value: unknown): number {
  if (value === undefined || value === null) return MIN_API_CODE_LENGTH;

  const length = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  if (
    typeof length !== "number" ||
    !Number.isInteger(length) ||
    length < MIN_API_CODE_LENGTH ||
    length > MAX_API_CODE_LENGTH
  ) {
    throw new InputError(`length must be a whole number from ${MIN_API_CODE_LENGTH} to ${MAX_API_CODE_LENGTH}.`);
  }
  return length;
}

function parseExpiresAt(value: unknown): string | null {
  if (value === undefined || value === null) return null;

  const time = typeof value === "string" ? Date.parse(value) : NaN;
  if (!(time > Date.now())) {
    throw new InputError("expiresAt must be a future ISO 8601 date and time.");
  }
  return new Date(time).toISOString();
}

function parseMessage(value: unknown): string | null {
  if (value === undefined || value === null) return null;

  if (typeof value !== "string" || value.length > MAX_MESSAGE_LENGTH) {
    throw new InputError(`message must be text of up to ${MAX_MESSAGE_LENGTH} characters.`);
  }
  return value.trim() || null;
}

async function readBody(request: Request): Promise<LinkInput> {
  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new InputError("Send a JSON object with a url.");
  }
  return body as LinkInput;
}

async function createLink(request: Request, readInput: () => Promise<LinkInput>, status: number) {
  const timings: string[] = [];
  const measure = async <T>(name: string, work: Promise<T>): Promise<T> => {
    const start = performance.now();
    try {
      return await work;
    } finally {
      timings.push(`${name};dur=${Math.round(performance.now() - start)}`);
    }
  };
  const getHeaders = () => ({ ...HEADERS, "Server-Timing": timings.join(", ") });

  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rateLimit = await measure("limit", checkRateLimit(`api:${ip}`));
    if (!rateLimit.allowed) {
      const retryAfter = rateLimit.waitSeconds ?? 30;
      return NextResponse.json(
        { error: `Too many links. Try again in ${retryAfter} seconds.`, retryAfter },
        { status: 429, headers: { ...getHeaders(), "Retry-After": String(retryAfter) } },
      );
    }

    const input = await readInput();
    if (input.code !== undefined || input.customCode !== undefined) {
      throw new InputError("Custom codes are not supported by the API.");
    }

    const link = await measure(
      "create",
      storage.createShortLink(parseUrl(input.url), {
        apiCodeLength: parseLength(input.length),
        expiresAt: parseExpiresAt(input.expiresAt),
        message: parseMessage(input.message),
      }),
    );
    const baseUrl = await getBaseUrl();

    cleanupExpiredLinksLazy().catch((error) => console.error("Cleanup failed:", error));

    return NextResponse.json(
      {
        code: link.code.slice(API_CODE_PREFIX.length),
        url: link.url,
        shortUrl: `${baseUrl}/${link.code}`,
        qrUrl: `${baseUrl}/api/qr/${link.code}`,
        statsUrl: `${baseUrl}/stats/${link.publicId}`,
        createdAt: link.createdAt,
        expiresAt: link.expiresAt,
      },
      { status, headers: getHeaders() },
    );
  } catch (error) {
    if (error instanceof InputError) {
      return NextResponse.json({ error: error.message }, { status: 400, headers: getHeaders() });
    }
    console.error("API link creation failed:", error);
    return NextResponse.json({ error: "The link could not be created." }, { status: 500, headers: getHeaders() });
  }
}

export function POST(request: Request) {
  return createLink(request, () => readBody(request), 201);
}

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  return createLink(request, async () => Object.fromEntries(params), 200);
}

/** HEAD would otherwise run GET and create a link. */
export function HEAD() {
  return new Response(null, { status: 405, headers: { ...HEADERS, Allow: "GET, POST, OPTIONS" } });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS });
}
