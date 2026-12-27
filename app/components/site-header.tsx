"use client";

import Link from "next/link";
import { useState } from "react";
import { HistoryIcon, MoonIcon, SettingsIcon, SunIcon } from "@/app/components/icons";
import { useLanguage, usePreferences } from "@/app/components/preferences-provider";
import SettingsDialog from "@/app/components/settings-dialog";
import { setPreferences } from "@/lib/preferences";

export default function SiteHeader() {
  const { t } = useLanguage();
  const { isDark } = usePreferences();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const themeLabel = isDark ? t.header.toLight : t.header.toDark;

  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 p-4 sm:px-6 sm:py-8">
        <Link
          href="/"
          className="rounded-md text-[1.625rem] font-extrabold tracking-tight text-primary sm:text-4xl"
        >
          QR Shorter
        </Link>
        <div className="flex gap-2">
          <Link href="/history" aria-label={t.header.history} title={t.header.history} className="btn-icon">
            <HistoryIcon className="size-[20px]" />
          </Link>
          <button
            type="button"
            onClick={() => setPreferences({ theme: isDark ? "light" : "dark" })}
            aria-label={themeLabel}
            title={themeLabel}
            className="btn-icon"
          >
            {isDark ? <SunIcon className="size-[20px]" /> : <MoonIcon className="size-[20px]" />}
          </button>
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            aria-haspopup="dialog"
            aria-label={t.header.settings}
            title={t.header.settings}
            className="btn-icon"
          >
            <SettingsIcon className="size-[20px]" />
          </button>
        </div>
      </header>
      <SettingsDialog open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </>
  );
}
