import type { Metadata } from "next";
import type { Viewport } from "next";
import Link from "next/link";
import Script from "next/script";
import "./globals.css";
import {
  getSeoBaseUrl,
  getOrganizationJsonLd,
  getWebsiteJsonLd,
  siteDescription,
  siteKeywords,
  siteName,
} from "@/lib/seo";
import { Inter } from "next/font/google";
import { LanguageProvider } from "@/app/components/preferences-provider";
import { getDictionary } from "@/lib/i18n";
import { PREFERENCES_SCRIPT } from "@/lib/preferences";
import { getServerLang } from "@/lib/server-lang";

const inter = Inter({ subsets: ["latin", "latin-ext"], variable: "--font-inter", display: "swap" });

const baseUrl = getSeoBaseUrl();
const ga4MeasurementId = process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID ?? "G-ZG85H43MBG";

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "URL Shortener & QR Code Generator",
    template: `%s | ${siteName}`,
  },
  description: siteDescription,
  keywords: siteKeywords,
  authors: [{ name: siteName }],
  creator: siteName,
  publisher: siteName,
  category: "technology",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName,
    title: siteName,
    description: siteDescription,
    url: "/",
  },
  twitter: {
    card: "summary",
    title: siteName,
    description: siteDescription,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#15794c",
  colorScheme: "light dark",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteJsonLd = getWebsiteJsonLd(baseUrl);
  const organizationJsonLd = getOrganizationJsonLd(baseUrl);

  const lang = await getServerLang();
  const t = getDictionary(lang);

  return (
    <html lang={lang} className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-screen flex flex-col">
        <script dangerouslySetInnerHTML={{ __html: PREFERENCES_SCRIPT }} />
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${ga4MeasurementId}`}
          strategy="afterInteractive"
        />
        <Script id="ga4-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
function gtag(){window.dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', '${ga4MeasurementId}');`}
        </Script>
        {/* Structured data helps Google understand the site as a Website entity. */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd) }}
        />
        <LanguageProvider lang={lang}>
          <div className="flex flex-1 flex-col">{children}</div>
        </LanguageProvider>
        <footer className="border-t border-line px-4 py-3 text-[0.8125rem] text-muted">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <span>© 2026 {siteName}</span>
            <Link href="/privacy" className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
              {t.footer.privacy}
            </Link>
          </div>
        </footer>
      </body>
    </html>
  );
}
