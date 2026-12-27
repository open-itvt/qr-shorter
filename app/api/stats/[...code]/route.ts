import { NextResponse } from "next/server";
import { getBaseUrl } from "@/lib/base-url";
import { storage } from "@/lib/storage";

export async function GET(
  _request: Request,
  context: { params: Promise<{ code: string[] }> },
) {
  // Links made with the API have a slash in their code: a/{code}.
  const code = (await context.params).code.join("/");
  const stats = await storage.getStats(code);

  if (!stats) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const baseUrl = await getBaseUrl();
  return NextResponse.json({
    // The code is public, so nothing here may lead to the private stats page.
    code: stats.code,
    url: stats.url,
    createdAt: stats.createdAt,
    lastAccessedAt: stats.lastAccessedAt,
    totalClicks: stats.totalClicks,
    qrScans: stats.qrScans,
    expiresAt: stats.expiresAt,
    message: stats.message,
    recentEvents: stats.recentEvents,
    shortUrl: `${baseUrl}/${stats.code}`,
    qrUrl: `${baseUrl}/api/qr/${stats.code}`,
  });
}
