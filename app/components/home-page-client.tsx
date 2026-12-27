"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ChevronIcon, PasteIcon } from "@/app/components/icons";
import { useLanguage } from "@/app/components/preferences-provider";
import SegmentedControl from "@/app/components/segmented-control";
import ShortenResult, { type ShortenedLink } from "@/app/components/shorten-result";
import SiteHeader from "@/app/components/site-header";
import { isReservedCode, isValidCode } from "@/lib/custom-code";
import { addToHistory } from "@/lib/history";

type ExpiryMode = "none" | "date" | "days";
type FormError = { field: "url" | "code" | "expiry"; message: string };

/** The host may stop an idle server after a few minutes. */
const WARM_UP_INTERVAL_MS = 4 * 60 * 1000;

function isWebUrl(value: string): boolean {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** Returns an ISO date, null for "no expiry", or undefined when the input is not valid. */
function getExpiresAt(mode: ExpiryMode, date: string, days: string): string | null | undefined {
  if (mode === "none") return null;

  if (mode === "date") {
    const end = new Date(`${date}T23:59:59.999`);
    return end.getTime() > Date.now() ? end.toISOString() : undefined;
  }

  const count = Number(days);
  if (!Number.isInteger(count) || count < 1 || count > 365) return undefined;
  return new Date(Date.now() + count * 24 * 60 * 60 * 1000).toISOString();
}

/** Decorative curve that joins the options tab to the card on wide screens. */
function TabCorner({ side }: { side: "left" | "right" }) {
  return (
    <div aria-hidden="true" className={`-mt-px hidden size-7 bg-surface md:block ${side === "left" ? "-mr-px" : "-ml-px"}`}>
      <div
        className={`size-full border-t border-line bg-background ${
          side === "left" ? "rounded-tr-3xl border-r" : "rounded-tl-3xl border-l"
        }`}
      />
    </div>
  );
}

export default function HomePageClient() {
  const { t } = useLanguage();
  const id = useId();
  const urlRef = useRef<HTMLInputElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const lastWarmUp = useRef(-Infinity);
  const [url, setUrl] = useState("");
  const [code, setCode] = useState("");
  const [expiryMode, setExpiryMode] = useState<ExpiryMode>("none");
  const [expiryDate, setExpiryDate] = useState("");
  const [expiryDays, setExpiryDays] = useState("7");
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<FormError | null>(null);
  const [retryAfter, setRetryAfter] = useState(0);
  const [result, setResult] = useState<ShortenedLink | null>(null);

  const isRateLimited = retryAfter > 0;
  useEffect(() => {
    if (!isRateLimited) return;
    const timer = window.setInterval(() => setRetryAfter((seconds) => Math.max(0, seconds - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [isRateLimited]);

  const warmUpServer = () => {
    const now = performance.now();
    if (now - lastWarmUp.current < WARM_UP_INTERVAL_MS) return;
    lastWarmUp.current = now;
    // Only saves time: the form works the same if this fails.
    fetch("/api/shorten").catch(() => {});
  };

  const showError = (field: FormError["field"], message: string) => {
    setError({ field, message });
    if (field === "url") {
      urlRef.current?.focus();
    } else {
      setIsExpanded(true);
      if (field === "code") codeRef.current?.focus();
    }
  };

  const pasteOrClear = async () => {
    warmUpServer();
    setError(null);
    if (url) {
      setUrl("");
    } else {
      try {
        setUrl((await navigator.clipboard.readText()).trim());
      } catch {
        showError("url", t.errors.clipboard);
      }
    }
    urlRef.current?.focus();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isLoading || isRateLimited) return;
    setError(null);

    const longUrl = url.trim();
    const customCode = code.trim();
    if (!isWebUrl(longUrl)) return showError("url", t.errors.url);
    if (customCode && !isValidCode(customCode)) return showError("code", t.errors.code);
    if (isReservedCode(customCode)) return showError("code", t.errors.codeReserved);

    const expiresAt = getExpiresAt(expiryMode, expiryDate, expiryDays);
    if (expiresAt === undefined) {
      return showError("expiry", expiryMode === "date" ? t.errors.expiryDate : t.errors.expiryDays);
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/shorten", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: longUrl, customCode: customCode || undefined, expiresAt }),
      });
      const payload = await response.json();

      if (response.status === 429) {
        setRetryAfter(Number(payload.retryAfter) || 30);
      } else if (!response.ok) {
        if (payload.error === "This custom code is already in use.") {
          showError("code", t.errors.codeTaken);
        } else {
          showError("url", t.errors.generic);
        }
      } else {
        const link = payload as ShortenedLink;
        addToHistory(link);
        setResult(link);
        setUrl("");
        setCode("");
        setExpiryMode("none");
        setIsExpanded(false);
      }
    } catch {
      showError("url", t.errors.generic);
    } finally {
      setIsLoading(false);
    }
  };

  const urlError = isRateLimited
    ? t.errors.rateLimit.replace("{seconds}", String(retryAfter))
    : error?.field === "url"
      ? error.message
      : null;

  const toggle = (
    <button
      type="button"
      onClick={() => setIsExpanded((current) => !current)}
      aria-expanded={isExpanded}
      aria-controls={`${id}-options`}
      className="flex min-h-11 w-full items-center justify-center gap-1.5 text-sm font-semibold"
    >
      {isExpanded ? t.home.fewerOptions : t.home.moreOptions}
      <ChevronIcon className={`size-[18px] motion-safe:transition-transform ${isExpanded ? "rotate-180" : ""}`} />
    </button>
  );

  return (
    <>
      <SiteHeader />
      {result ? (
        <ShortenResult link={result} onReset={() => setResult(null)} />
      ) : (
        <main className="mx-auto flex w-full max-w-[51rem] flex-col gap-6 px-4 pb-12 pt-3 sm:gap-10 sm:px-6 sm:pt-4">
          <div className="text-center">
            <h1 className="text-balance text-[2rem] font-extrabold leading-[1.12] tracking-tight sm:text-[3.375rem]">
              <span className="text-primary">{t.home.titleAccent}</span>
              {t.home.titleRest}
            </h1>
            <p className="mx-auto mt-3.5 max-w-[34em] text-pretty text-base leading-relaxed text-muted sm:mt-6 sm:text-lg">
              {t.home.description}
            </p>
          </div>

          <form onSubmit={submit} onFocus={warmUpServer} noValidate>
            <div className="card px-3 pb-1.5 pt-3 md:rounded-4xl md:p-4">
              <div className="flex flex-col gap-3 md:flex-row">
                <div
                  className={`flex min-h-15 min-w-0 flex-1 items-center rounded-full border bg-surface pr-2 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary ${
                    urlError ? "border-danger" : "border-line"
                  }`}
                >
                  <input
                    ref={urlRef}
                    type="url"
                    required
                    aria-label={t.home.urlLabel}
                    aria-invalid={urlError ? true : undefined}
                    aria-describedby={urlError ? `${id}-url-error` : undefined}
                    placeholder={t.home.urlPlaceholder}
                    autoComplete="off"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    value={url}
                    onChange={(event) => {
                      setUrl(event.target.value);
                      setError(null);
                    }}
                    className="h-14 min-w-0 flex-1 rounded-full bg-transparent pl-6 pr-2 text-base outline-none placeholder:text-muted placeholder:opacity-100"
                  />
                  <button
                    type="button"
                    onClick={pasteOrClear}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-track px-4 text-sm font-semibold"
                  >
                    {url ? (
                      t.home.clear
                    ) : (
                      <>
                        <PasteIcon className="size-[18px]" />
                        {t.home.paste}
                      </>
                    )}
                  </button>
                </div>
                <button type="submit" disabled={isLoading || isRateLimited} className="btn-primary md:min-h-15">
                  {isLoading ? t.home.submitting : t.home.submit}
                </button>
              </div>

              {urlError ? (
                <p
                  id={`${id}-url-error`}
                  role={isRateLimited ? undefined : "alert"}
                  className="mx-3 mt-2.5 text-sm font-semibold text-danger"
                >
                  {urlError}
                </p>
              ) : null}

              <div id={`${id}-options`} hidden={!isExpanded} className="px-1 pt-5">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor={`${id}-code`} className="text-sm font-semibold">
                    {t.home.codeLabel}
                  </label>
                  <div
                    className={`flex min-h-13 items-center rounded-full border pl-5 pr-1.5 has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-primary ${
                      error?.field === "code" ? "border-danger" : "border-line"
                    }`}
                  >
                    <span className="shrink-0 text-base text-muted">go.itvt.xyz/</span>
                    <input
                      ref={codeRef}
                      id={`${id}-code`}
                      type="text"
                      maxLength={30}
                      placeholder={t.home.codePlaceholder}
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-invalid={error?.field === "code" ? true : undefined}
                      aria-describedby={`${id}-code-hint`}
                      value={code}
                      onChange={(event) => {
                        setCode(event.target.value);
                        setError(null);
                      }}
                      className="h-12 min-w-0 flex-1 bg-transparent pr-2 text-base outline-none placeholder:text-muted placeholder:opacity-100"
                    />
                  </div>
                  <p
                    id={`${id}-code-hint`}
                    role={error?.field === "code" ? "alert" : undefined}
                    className={`text-[0.8125rem] leading-snug ${
                      error?.field === "code" ? "font-semibold text-danger" : "text-muted"
                    }`}
                  >
                    {error?.field === "code" ? error.message : t.home.codeHint}
                  </p>
                </div>

                <div className="mt-5 flex flex-col gap-1.5">
                  <h2 id={`${id}-expiry`} className="text-sm font-semibold">
                    {t.home.expiryLabel}
                  </h2>
                  <SegmentedControl
                    labelledBy={`${id}-expiry`}
                    value={expiryMode}
                    onChange={(mode) => {
                      setExpiryMode(mode);
                      setError(null);
                    }}
                    options={[
                      { value: "none", label: t.home.expiryNone },
                      { value: "date", label: t.home.expiryDate },
                      { value: "days", label: t.home.expiryDays },
                    ]}
                  />
                  {expiryMode === "date" ? (
                    <div className="mt-1.5 flex flex-col gap-1.5">
                      <input
                        type="date"
                        aria-label={t.home.expiryDateLabel}
                        aria-describedby={`${id}-date-hint`}
                        value={expiryDate}
                        onChange={(event) => {
                          setExpiryDate(event.target.value);
                          setError(null);
                        }}
                        className="field h-12 px-5"
                      />
                      <p id={`${id}-date-hint`} className="text-[0.8125rem] text-muted">
                        {t.home.expiryDateHint}
                      </p>
                    </div>
                  ) : null}
                  {expiryMode === "days" ? (
                    <label className="mt-1.5 flex items-center gap-3 text-[0.9375rem]">
                      <input
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={365}
                        value={expiryDays}
                        onChange={(event) => {
                          setExpiryDays(event.target.value);
                          setError(null);
                        }}
                        className="field h-12 max-w-28 px-5"
                      />
                      {t.home.expiryDaysLabel}
                    </label>
                  ) : null}
                  {error?.field === "expiry" ? (
                    <p role="alert" className="text-sm font-semibold text-danger">
                      {error.message}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-1.5 md:hidden">{toggle}</div>
            </div>

            <div className="hidden items-start justify-center md:flex">
              <TabCorner side="left" />
              <div className="-mt-px w-48 rounded-b-3xl border border-t-0 border-line bg-surface">{toggle}</div>
              <TabCorner side="right" />
            </div>
          </form>
        </main>
      )}
    </>
  );
}
