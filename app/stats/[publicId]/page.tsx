import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BrowserStats from "@/app/components/browser-stats";
import CopyButton from "@/app/components/copy-button";
import DeviceStats from "@/app/components/device-stats";
import LocalDate from "@/app/components/local-date";
import QrCode from "@/app/components/qr-code";
import SiteHeader from "@/app/components/site-header";
import { PrivateAddress, RefreshButton } from "@/app/components/stats-actions";
import { getBaseUrl } from "@/lib/base-url";
import { toBrowserShares } from "@/lib/browsers";
import { displayUrl, getDictionary, plural } from "@/lib/i18n";
import { siteName } from "@/lib/seo";
import { getServerLang } from "@/lib/server-lang";
import { isLinkExpired, storage } from "@/lib/storage";

export const dynamic = "force-dynamic";

type StatsPageProps = {
  params: Promise<{ publicId: string }>;
};

export async function generateMetadata({ params }: StatsPageProps): Promise<Metadata> {
  const { publicId } = await params;
  const stats = await storage.getStatsByPublicId(publicId);
  const t = getDictionary(await getServerLang());

  return {
    title: { absolute: [t.stats.title, stats?.code].filter(Boolean).join(" ") + ` | ${siteName}` },
    description: t.stats.description,
    robots: {
      index: false,
      follow: false,
    },
    alternates: {
      canonical: stats ? `/stats/${stats.publicId}` : "/stats",
    },
  };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4 border-t border-line py-3">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold">{children}</dd>
    </div>
  );
}

function BigNumber({ value, label }: { value: number; label: string }) {
  return (
    <p className="flex min-w-0 flex-col text-sm text-muted">
      <span className="text-[2.75rem] font-extrabold leading-[1.1] tracking-tight text-foreground tabular-nums">{value}</span>
      {label}
    </p>
  );
}

export default async function StatsDetailsPage({ params }: StatsPageProps) {
  const { publicId } = await params;
  const stats = await storage.getStatsByPublicId(publicId);

  if (!stats) {
    notFound();
  }

  const lang = await getServerLang();
  const t = getDictionary(lang);
  const baseUrl = await getBaseUrl();
  const shortUrl = `${baseUrl}/${stats.code}`;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-[51rem] gap-3 px-4 pb-12 pt-3 sm:gap-4 sm:px-6 sm:pt-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:items-start">
        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <section className="card flex flex-col gap-3.5 p-5">
            <div>
              <h1 className="text-[1.625rem] font-extrabold leading-tight tracking-tight text-primary wrap-anywhere md:text-[2rem]">
                {displayUrl(shortUrl)}
              </h1>
              <p className="mt-1 text-sm text-muted wrap-anywhere">
                {t.stats.leadsTo}{" "}
                <a href={stats.url} rel="noreferrer" className="hover:underline">
                  {displayUrl(stats.url)}
                </a>
              </p>
            </div>
            <CopyButton value={shortUrl} className="btn-primary md:min-h-12 md:self-start md:text-[0.9375rem]" />
          </section>

          <section className="card px-5 pb-3 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 className="text-lg font-extrabold">{t.stats.title}</h2>
              <RefreshButton />
            </div>
            <div className="grid grid-cols-2 gap-4 pb-5 pt-2.5">
              <BigNumber value={stats.totalClicks} label={plural(lang, stats.totalClicks, t.stats.total)} />
              <BigNumber value={stats.qrScans} label={t.stats.fromQr} />
            </div>
            <dl className="text-[0.9375rem]">
              <Row label={t.stats.created}>
                <LocalDate value={stats.createdAt} />
              </Row>
              <Row label={t.stats.lastAccessed}>
                {stats.lastAccessedAt ? <LocalDate value={stats.lastAccessedAt} /> : t.stats.never}
              </Row>
              <Row label={isLinkExpired(stats) ? t.stats.expired : t.stats.expires}>
                {stats.expiresAt ? <LocalDate value={stats.expiresAt} /> : t.stats.noExpiry}
              </Row>
            </dl>
          </section>

          <BrowserStats shares={toBrowserShares(stats.browsers)} lang={lang} />
        </div>

        <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
          <DeviceStats counts={stats.devices} lang={lang} />
          {isLinkExpired(stats) ? null : (
            <section className="card flex flex-col items-center gap-4 p-5">
              <h2 className="self-start text-lg font-extrabold">{t.qr.title}</h2>
              <QrCode
                code={stats.code}
                alt={t.qr.alt.replace("{url}", displayUrl(shortUrl))}
                className="w-[178px] md:w-full md:max-w-[226px]"
              />
              <a
                href={`/api/qr/${stats.code}?format=jpg&download=1`}
                download={`qr-${stats.code.replace("/", "-")}.jpg`}
                className="btn-secondary w-full"
              >
                {t.qr.download}
              </a>
            </section>
          )}
          <PrivateAddress url={`${baseUrl}/stats/${stats.publicId}`} />
        </div>
      </main>
    </>
  );
}
