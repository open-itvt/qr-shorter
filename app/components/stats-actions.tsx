"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useCopy } from "@/app/components/copy-button";
import { CheckIcon, CopyIcon, ResetIcon } from "@/app/components/icons";
import { useLanguage } from "@/app/components/preferences-provider";

export function RefreshButton() {
  const { t } = useLanguage();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [clicks, setClicks] = useState(0);
  const [shownFor, setShownFor] = useState(0);
  const isDone = !isPending && clicks > shownFor;

  useEffect(() => {
    if (!isDone) return;
    const timer = window.setTimeout(() => setShownFor(clicks), 2000);
    return () => window.clearTimeout(timer);
  }, [isDone, clicks]);

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => {
        setClicks((count) => count + 1);
        startTransition(() => router.refresh());
      }}
      className="btn-text"
    >
      <ResetIcon className="size-4" />
      <span aria-live="polite">
        {isPending ? t.stats.refreshing : isDone ? t.stats.refreshed : t.stats.refresh}
      </span>
    </button>
  );
}

export function PrivateAddress({ url }: { url: string }) {
  const { t } = useLanguage();
  const { status, copy } = useCopy(url);

  return (
    <section className="flex min-w-0 items-center gap-3 rounded-card bg-track py-4 pl-5 pr-4">
      <div className="min-w-0 flex-1">
        <h2 className="text-sm font-semibold">{t.stats.privateTitle}</h2>
        <p aria-live="polite" className="mt-0.5 text-[0.8125rem] leading-snug text-muted">
          {status === "copied" ? t.copy.copied : status === "failed" ? t.copy.failed : t.stats.privateHint}
        </p>
      </div>
      <button type="button" onClick={copy} aria-label={t.stats.copyPrivate} title={t.stats.copyPrivate} className="btn-icon">
        {status === "copied" ? <CheckIcon className="size-[18px]" /> : <CopyIcon className="size-[18px]" />}
      </button>
    </section>
  );
}
