"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import CopyButton from "@/app/components/copy-button";
import LocalDate from "@/app/components/local-date";
import { useLanguage } from "@/app/components/preferences-provider";
import SiteHeader from "@/app/components/site-header";
import { getStoredHistory, parseHistory, subscribeToHistory } from "@/lib/history";
import { displayUrl } from "@/lib/i18n";

const compactButton = "btn-secondary min-h-11 px-4 text-sm";

export default function HistoryPageClient() {
  const { t } = useLanguage();
  const stored = useSyncExternalStore(subscribeToHistory, getStoredHistory, () => null);
  const items = useMemo(() => (stored === null ? null : parseHistory(stored)), [stored]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[51rem] flex-col gap-6 px-4 pb-12 pt-3 sm:gap-10 sm:px-6 sm:pt-4">
        <div className="text-center">
          <h1 className="text-balance text-[2rem] font-extrabold leading-[1.12] tracking-tight sm:text-[3.375rem]">
            {t.history.title}
          </h1>
          <p className="mt-3.5 text-base leading-relaxed text-muted sm:mt-6 sm:text-lg">{t.history.description}</p>
        </div>

        {items?.length === 0 ? (
          <section className="card flex flex-col items-center p-6 text-center">
            <h2 className="text-lg font-extrabold">{t.history.emptyTitle}</h2>
            <p className="mt-1 text-sm text-muted">{t.history.emptyDescription}</p>
            <Link href="/" className="btn-primary mt-5">
              {t.history.shorten}
            </Link>
          </section>
        ) : null}

        {items && items.length > 0 ? (
          <ul aria-label={t.history.listLabel} className="flex flex-col gap-3">
            {items.map((item) => (
              <li key={item.publicId} className="card flex flex-col gap-4 p-5 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <h2 className="text-lg font-extrabold leading-snug tracking-tight wrap-anywhere">
                    <a href={item.shortUrl} className="text-primary hover:underline">
                      {displayUrl(item.shortUrl)}
                    </a>
                  </h2>
                  <p title={item.url} className="truncate text-sm text-muted">
                    {displayUrl(item.url)}
                  </p>
                  <p className="mt-1 text-[0.8125rem] text-muted">
                    {t.history.createdAt} <LocalDate value={item.createdAt} />
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <CopyButton
                    value={item.shortUrl}
                    label={t.history.copy}
                    className="btn-primary min-h-11 px-4 text-sm"
                  />
                  <a href={item.statsUrl} className={compactButton}>
                    {t.history.stats}
                  </a>
                  <a href={item.qrDownloadUrl} download={`qr-${item.code}.jpg`} className={compactButton}>
                    {t.history.downloadQr}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </main>
    </>
  );
}
