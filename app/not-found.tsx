import Link from "next/link";
import RequestedAddress from "@/app/components/requested-address";
import SiteHeader from "@/app/components/site-header";
import { getDictionary } from "@/lib/i18n";
import { getServerLang } from "@/lib/server-lang";

export default async function NotFound() {
  const t = getDictionary(await getServerLang());

  return (
    <>
      <title>{`${t.notFound.title} | QR Shorter`}</title>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-[28.25rem] flex-1 flex-col items-center justify-center px-4 py-12 text-center">
        {/* The zero is a QR finder pattern. */}
        <div
          role="img"
          aria-label="404"
          className="flex items-center gap-3 text-[128px] font-extrabold leading-[92px] tracking-tighter text-primary"
        >
          <span aria-hidden="true">4</span>
          <svg aria-hidden="true" width="92" height="92" viewBox="0 0 7 7">
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M1 0h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V1a1 1 0 0 1 1-1zM1 1v5h5V1z"
            />
            <rect x="2" y="2" width="3" height="3" rx="0.4" fill="currentColor" />
          </svg>
          <span aria-hidden="true">4</span>
        </div>
        <h1 className="mt-10 text-[1.625rem] font-extrabold leading-tight tracking-tight">{t.notFound.title}</h1>
        <p className="mt-3 text-pretty text-base leading-relaxed text-muted">{t.notFound.description}</p>
        <RequestedAddress />
        <Link href="/" className="btn-primary mt-8 w-full">
          {t.notFound.shorten}
        </Link>
        <Link href="/history" className="btn-secondary mt-3 w-full">
          {t.notFound.history}
        </Link>
      </main>
    </>
  );
}
