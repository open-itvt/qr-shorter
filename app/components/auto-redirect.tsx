"use client";

import { useEffect, useState } from "react";
import { CheckIcon } from "@/app/components/icons";
import { useLanguage, usePreferences } from "@/app/components/preferences-provider";
import { displayUrl, plural } from "@/lib/i18n";
import { getPreferences, setPreferences } from "@/lib/preferences";

type AutoRedirectProps = {
  targetUrl: string;
  message?: string | null;
  delaySeconds?: number;
};

function getHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return displayUrl(url);
  }
}

/** How long the check mark is shown after the countdown. Matches --animate-check in globals.css. */
const CHECK_DURATION_MS = 800;

/** Countdown drawn as a QR finder pattern. */
function CountdownMarker({ progress, isPaused, children }: { progress: number; isPaused: boolean; children?: React.ReactNode }) {
  return (
    <div aria-hidden="true" className="relative size-[112px] text-primary">
      <svg width="112" height="112" viewBox="0 0 112 112" fill="none" strokeWidth="10">
        <rect x="6" y="6" width="100" height="100" rx="26" className="stroke-track" />
        <rect
          x="6"
          y="6"
          width="100"
          height="100"
          rx="26"
          pathLength="100"
          strokeDasharray={`${progress * 100} 100`}
          className={progress > 0 ? "stroke-current motion-safe:transition-[stroke-dasharray] motion-safe:duration-300" : "stroke-none"}
        />
      </svg>
      <div
        className={`absolute inset-[26px] flex items-center justify-center rounded-[14px] text-[34px] font-extrabold tabular-nums ${
          isPaused ? "bg-track text-foreground" : "bg-primary text-on-primary"
        }`}
      >
        {isPaused ? (
          <svg width="26" height="26" viewBox="0 0 26 26" fill="currentColor">
            <rect x="4" y="3" width="6" height="20" rx="2" />
            <rect x="16" y="3" width="6" height="20" rx="2" />
          </svg>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export default function AutoRedirect({ targetUrl, message, delaySeconds = 5 }: AutoRedirectProps) {
  const { lang, t } = useLanguage();
  const { redirectScreen } = usePreferences();
  const [secondsLeft, setSecondsLeft] = useState(delaySeconds);
  const [isPaused, setIsPaused] = useState(false);
  const [isSkipped, setIsSkipped] = useState(false);
  const isOpening = isSkipped || secondsLeft <= 0;

  // Only the choice saved before this visit skips the screen: the checkbox is about next time.
  useEffect(() => {
    if (!getPreferences().redirectScreen) {
      window.location.replace(targetUrl);
    }
  }, [targetUrl]);

  useEffect(() => {
    if (!isOpening) return;
    // "Go now" leaves at once; the countdown lets the check mark finish first.
    const timer = window.setTimeout(() => window.location.replace(targetUrl), isSkipped ? 0 : CHECK_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [isOpening, isSkipped, targetUrl]);

  useEffect(() => {
    if (isPaused || isOpening) return;
    const timer = window.setInterval(() => {
      // Do not leave while the visitor is in the settings.
      if (document.querySelector("dialog[open]")) return;
      setSecondsLeft((seconds) => seconds - 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPaused, isOpening]);

  const status = isOpening
    ? t.redirect.opening
    : isPaused
      ? t.redirect.paused
      : plural(lang, secondsLeft, t.redirect.countdown);

  return (
    <div className="flex flex-col items-center text-center">
      <CountdownMarker progress={isPaused ? 1 : secondsLeft / delaySeconds} isPaused={isPaused && !isOpening}>
        {isOpening ? (
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 12.5 4 4 8-9" pathLength="100" strokeDasharray="100" className="motion-safe:animate-check" />
          </svg>
        ) : (
          secondsLeft
        )}
      </CountdownMarker>

      <p className="mt-5 text-[0.9375rem] text-muted">{status}</p>
      <h1 className="mt-1 max-w-full text-[2rem] font-extrabold leading-tight tracking-tight wrap-anywhere">
        {getHostname(targetUrl)}
      </h1>
      <a
        href={targetUrl}
        title={targetUrl}
        rel="noreferrer"
        className="mt-2 line-clamp-3 max-w-full text-sm text-muted hover:underline wrap-anywhere"
      >
        {targetUrl}
      </a>
      {/* Announces a change of state, not every second. */}
      <p role="status" className="sr-only">
        {isOpening ? t.redirect.opening : isPaused ? t.redirect.paused : ""}
      </p>

      {message ? (
        <section className="card mt-6 w-full px-5 py-4 text-left">
          <h2 className="text-[0.8125rem] font-semibold text-muted">{t.redirect.message}</h2>
          <p className="mt-1 whitespace-pre-line text-base wrap-anywhere">{message}</p>
        </section>
      ) : null}

      <button type="button" onClick={() => setIsSkipped(true)} className="btn-primary mt-6 w-full">
        {t.redirect.proceed}
      </button>
      <button
        type="button"
        disabled={isOpening}
        onClick={() => setIsPaused((paused) => !paused)}
        className="btn-secondary mt-3 w-full disabled:opacity-60"
      >
        {isPaused ? t.redirect.resume : t.redirect.pause}
      </button>

      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-2.5 text-left text-sm">
        <span className="relative flex size-[24px] shrink-0">
          <input
            type="checkbox"
            checked={!redirectScreen}
            onChange={(event) => setPreferences({ redirectScreen: !event.target.checked })}
            className="peer size-full cursor-pointer appearance-none rounded-lg border-2 border-muted bg-surface checked:border-primary checked:bg-primary"
          />
          <CheckIcon className="pointer-events-none absolute inset-[2px] hidden size-[20px] stroke-3 text-on-primary peer-checked:block" />
        </span>
        {t.redirect.skip}
      </label>
    </div>
  );
}
