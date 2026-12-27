import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import AutoRedirect from "@/app/components/auto-redirect";
import SiteHeader from "@/app/components/site-header";
import { detectBrowser } from "@/lib/browsers";
import { detectDevice } from "@/lib/devices";
import { getSeoBaseUrl, siteName } from "@/lib/seo";
import { isLinkExpired, storage } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

async function loadLink(code: string) {
  const link = await storage.getByCode(code);

  if (!link || isLinkExpired(link)) {
    notFound();
  }

  return link;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const link = await loadLink(code);
  const baseUrl = getSeoBaseUrl();
  const shortUrl = `${baseUrl}/${code}`;

  return {
    title: `URL Shorter - ${link.url}`,
    description: "Redirect to other page",
    robots: {
      index: false,
      follow: false,
    },
    openGraph: {
      type: "website",
      siteName,
      title: `URL Shorter - ${link.url}`,
      description: "Redirect to other page",
      url: shortUrl,
    },
    twitter: {
      card: "summary",
      title: `URL Shorter - ${link.url}`,
      description: "Redirect to other page",
    },
    alternates: {
      canonical: shortUrl,
    },
  };
}

function getClientIp(headerStore: Headers): string | null {
  const forwardedFor = headerStore.get("x-forwarded-for");
  if (!forwardedFor) {
    return null;
  }
  return forwardedFor.split(",")[0]?.trim() ?? null;
}

export default async function ShortCodePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ src?: string }>;
}) {
  const { code } = await params;
  const { src } = await searchParams;
  const link = await storage.getByCode(code);

  if (!link || isLinkExpired(link)) {
    notFound();
  }

  const headerStore = await headers();
  const userAgent = headerStore.get("user-agent");
  const isQrScan = src === "qr";

  await storage.recordRedirect(code, {
    type: isQrScan ? "qr_scan" : "redirect",
    ip: getClientIp(headerStore),
    device: detectDevice(userAgent),
    browser: detectBrowser(userAgent),
    referer: headerStore.get("referer"),
  });

  return (
    <>
      <SiteHeader />
      <main className="redirect-screen mx-auto w-full max-w-[32rem] px-4 pb-10 pt-7 sm:pt-10">
        {/* The metadata above is used by crawlers and social previews. */}
        <AutoRedirect targetUrl={link.url} message={link.message} />
      </main>
    </>
  );
}
