"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { CloseIcon, CopyIcon, ResetIcon } from "@/app/components/icons";
import { useLanguage, usePreferences } from "@/app/components/preferences-provider";
import SegmentedControl from "@/app/components/segmented-control";
import { LANGUAGE_COOKIE, type Lang } from "@/lib/i18n";
import {
  FONT_SIZE_STEP,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  resetPreferences,
  setPreferences,
  type ContrastMode,
} from "@/lib/preferences";

type SettingsDialogProps = {
  open: boolean;
  onClose: () => void;
};

const subscribeToNothing = () => () => {};

function Setting({ id, label, value, children }: { id: string; label: string; value?: string; children: React.ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-1.5">
      <div className="flex justify-between gap-3 text-sm">
        <h3 id={id} className="font-semibold">
          {label}
        </h3>
        {value ? <span className="tabular-nums text-muted">{value}</span> : null}
      </div>
      {children}
    </section>
  );
}

export default function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const id = useId();
  const { lang, t } = useLanguage();
  const preferences = usePreferences();
  const host = useSyncExternalStore(subscribeToNothing, () => window.location.host, () => "go.itvt.xyz");
  const labels = t.settings;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const changeLanguage = (next: Lang) => {
    document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
    router.refresh();
  };

  const contrastOptions: { value: ContrastMode; label: string }[] = [
    { value: "default", label: labels.contrastDefault },
    { value: "high", label: labels.contrastHigh },
    { value: "extra", label: labels.contrastExtra },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={`${id}-title`}
      onClose={onClose}
      onClick={(event) => {
        // The dialog has no padding, so only a click on the backdrop targets it.
        if (event.target === event.currentTarget) onClose();
      }}
      className="mx-0 mb-0 mt-auto max-h-[calc(100dvh-2rem)] w-full max-w-none overflow-hidden rounded-t-card border border-line bg-surface p-0 text-foreground backdrop:bg-[rgb(2_6_23/0.55)] open:flex sm:m-auto sm:max-h-[calc(100dvh-3rem)] sm:w-[calc(100%-3rem)] sm:max-w-[50rem] sm:rounded-4xl"
    >
      <div className="flex min-h-0 w-full flex-col">
        <div className="flex items-center justify-between gap-4 px-5 pb-3 pt-3.5 sm:px-8 sm:pb-4 sm:pt-6">
          <h2 id={`${id}-title`} className="text-[1.375rem] font-extrabold leading-tight tracking-tight sm:text-[1.75rem]">
            {labels.title}
          </h2>
          <button type="button" onClick={onClose} aria-label={labels.close} title={labels.close} className="btn-icon">
            <CloseIcon />
          </button>
        </div>

        <div className="grid min-h-0 gap-4 overflow-y-auto px-5 pb-2 pt-1 sm:gap-x-8 sm:gap-y-6 sm:px-8 sm:pb-6 md:grid-cols-2 md:items-start">
          <div className="flex items-center gap-3 rounded-[1.25rem] border border-line bg-background py-3.5 pl-[1.125rem] pr-3.5 md:col-span-2">
            <div className="min-w-0 flex-1">
              <p className="text-[1.0625rem] font-bold leading-snug text-primary wrap-anywhere">
                {host}/{t.home.codePlaceholder}
              </p>
              <p className="text-sm text-muted">{labels.preview}</p>
            </div>
            <span
              aria-hidden="true"
              className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-primary text-on-primary"
            >
              <CopyIcon className="size-[18px]" />
            </span>
          </div>

          <Setting id={`${id}-theme`} label={labels.theme}>
            <SegmentedControl
              labelledBy={`${id}-theme`}
              value={preferences.theme}
              onChange={(theme) => setPreferences({ theme })}
              options={[
                { value: "light", label: labels.themeLight },
                { value: "dark", label: labels.themeDark },
                { value: "auto", label: labels.themeAuto },
              ]}
            />
          </Setting>

          <Setting id={`${id}-contrast`} label={labels.contrast}>
            <div role="group" aria-labelledby={`${id}-contrast`} className="flex flex-wrap gap-2">
              {contrastOptions.map(({ value, label }) => {
                const selected = preferences.contrast === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPreferences({ contrast: value })}
                    className={`flex min-h-16 min-w-fit flex-1 basis-0 flex-col items-center justify-center gap-1.5 rounded-2xl border p-2 text-[0.8125rem] font-semibold ${
                      selected ? "border-primary ring-1 ring-primary" : "border-line hover:bg-track"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      data-swatch={`${preferences.isDark ? "dark" : "light"}-${value}`}
                      className="flex h-6 w-full items-center justify-between rounded-lg border border-line bg-background px-1.5"
                    >
                      <span className="h-1 w-[45%] rounded-full bg-foreground" />
                      <span className="h-2.5 w-[28%] rounded-full bg-primary" />
                    </span>
                    {label}
                  </button>
                );
              })}
            </div>
          </Setting>

          <Setting id={`${id}-font`} label={labels.font}>
            <SegmentedControl
              labelledBy={`${id}-font`}
              value={preferences.font}
              onChange={(font) => setPreferences({ font })}
              options={[
                { value: "default", label: labels.fontDefault, className: "font-sans" },
                { value: "readable", label: labels.fontReadable, className: "font-[Verdana,Arial,sans-serif]" },
                { value: "serif", label: labels.fontSerif, className: "font-[Georgia,Cambria,serif]" },
              ]}
            />
          </Setting>

          <Setting id={`${id}-size`} label={labels.fontSize} value={`${preferences.fontSize}%`}>
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label={labels.smaller}
                disabled={preferences.fontSize <= MIN_FONT_SIZE}
                onClick={() => setPreferences({ fontSize: preferences.fontSize - FONT_SIZE_STEP })}
                className="btn-icon text-[14px] font-bold disabled:opacity-50"
              >
                A
              </button>
              <input
                type="range"
                aria-labelledby={`${id}-size`}
                aria-valuetext={`${preferences.fontSize}%`}
                min={MIN_FONT_SIZE}
                max={MAX_FONT_SIZE}
                step={FONT_SIZE_STEP}
                value={preferences.fontSize}
                onChange={(event) => setPreferences({ fontSize: Number(event.target.value) })}
                className="h-11 min-w-0 flex-1 cursor-pointer accent-primary"
              />
              <button
                type="button"
                aria-label={labels.bigger}
                disabled={preferences.fontSize >= MAX_FONT_SIZE}
                onClick={() => setPreferences({ fontSize: preferences.fontSize + FONT_SIZE_STEP })}
                className="btn-icon text-[21px] font-bold disabled:opacity-50"
              >
                A
              </button>
            </div>
          </Setting>

          <Setting id={`${id}-language`} label={labels.language}>
            <SegmentedControl
              labelledBy={`${id}-language`}
              value={lang}
              onChange={changeLanguage}
              options={[
                { value: "pl", label: "Polski", lang: "pl" },
                { value: "en", label: "English", lang: "en" },
              ]}
            />
          </Setting>

          <div className="flex min-w-0 items-center gap-4">
            <div className="min-w-0 flex-1">
              <h3 id={`${id}-redirect`} className="text-sm font-semibold">
                {labels.redirectScreen}
              </h3>
              <p id={`${id}-redirect-hint`} className="mt-0.5 text-[0.8125rem] leading-snug text-muted">
                {labels.redirectScreenHint}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={preferences.redirectScreen}
              aria-labelledby={`${id}-redirect`}
              aria-describedby={`${id}-redirect-hint`}
              onClick={() => setPreferences({ redirectScreen: !preferences.redirectScreen })}
              className="flex h-[44px] w-[56px] shrink-0 items-center rounded-full"
            >
              <span
                className={`flex h-[32px] w-full items-center rounded-full p-[4px] transition-colors ${
                  preferences.redirectScreen ? "bg-primary" : "bg-muted"
                }`}
              >
                <span
                  className={`size-[24px] rounded-full motion-safe:transition-transform ${
                    preferences.redirectScreen ? "translate-x-[24px] bg-on-primary" : "bg-surface"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-3 px-5 pb-3 pt-2 sm:px-8 sm:pb-6">
          <p className="text-[0.8125rem] text-muted">{labels.instant}</p>
          <button type="button" onClick={resetPreferences} className="btn-text">
            <ResetIcon className="size-4" />
            {labels.reset}
          </button>
        </div>
      </div>
    </dialog>
  );
}
