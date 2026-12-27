"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import CopyButton from "@/app/components/copy-button";
import { useLanguage } from "@/app/components/preferences-provider";
import QrCode from "@/app/components/qr-code";
import { displayUrl, plural } from "@/lib/i18n";

export type ShortenedLink = {
  code: string;
  publicId: string;
  url: string;
  shortUrl: string;
  qrUrl: string;
  statsUrl: string;
  expiresAt: string | null;
  stats: { totalClicks: number; qrScans: number };
};

export default function ShortenResult({ link, onReset }: { link: ShortenedLink; onReset: () => void }) {
  const { lang, t } = useLanguage();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shortUrl = displayUrl(link.shortUrl);

  useEffect(() => {
    headingRef.current?.focus();
    window.scrollTo({ top: 0 });
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-[28.25rem] flex-col gap-3 px-4 pb-8 pt-3">
      <h1
        ref={headingRef}
        tabIndex={-1}
        className="text-center text-[1.75rem] font-extrabold leading-tight tracking-tight outline-none"
      >
        {t.result.title}
      </h1>

      <div className="card flex flex-col items-center gap-4 p-5">
        <QrCode code={link.code} alt={t.qr.alt.replace("{url}", shortUrl)} className="w-[178px]" />
        <div className="max-w-full text-center">
          <a
            href={link.shortUrl}
            target="_blank"
            rel="noreferrer"
            className="text-[1.375rem] font-extrabold leading-snug tracking-tight text-primary hover:underline wrap-anywhere"
          >
            {shortUrl}
          </a>
          <p title={link.url} className="line-clamp-2 text-sm text-muted wrap-anywhere">
            {displayUrl(link.url)}
          </p>
        </div>
        <CopyButton value={link.shortUrl} className="btn-primary w-full" />
        <a href={`/api/qr/${link.code}?format=jpg&download=1`} download={`qr-${link.code}.jpg`} className="btn-secondary w-full">
          {t.qr.download}
        </a>
      </div>

      <div className="card flex flex-wrap items-center gap-x-6 gap-y-2 px-5 py-4">
        <p className="flex flex-col text-[0.8125rem] text-muted">
          <span className="text-[1.375rem] font-extrabold leading-7 text-foreground">{link.stats.totalClicks}</span>
          {plural(lang, link.stats.totalClicks, t.result.clicks)}
        </p>
        <p className="flex flex-col text-[0.8125rem] text-muted">
          <span className="text-[1.375rem] font-extrabold leading-7 text-foreground">{link.stats.qrScans}</span>
          {plural(lang, link.stats.qrScans, t.result.qrScans)}
        </p>
        <Link href={`/stats/${link.publicId}`} className="btn-text ml-auto font-bold text-primary">
          {t.result.stats}
        </Link>
      </div>

      <p className="text-center text-[0.8125rem] text-muted">{t.result.statsWarning}</p>
      <button type="button" onClick={onReset} className="btn-text self-center text-[0.9375rem]">
        {t.result.another}
      </button>
    </main>
  );
}
