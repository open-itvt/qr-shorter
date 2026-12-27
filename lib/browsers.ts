import { isAutomated } from "@/lib/automated-visits";
import { toPercentages } from "@/lib/visit-counts";

export const BROWSERS = ["chrome", "safari", "edge", "firefox", "samsung", "opera", "other"] as const;

export type Browser = (typeof BROWSERS)[number];
export type BrowserCounts = Record<Browser, number>;
export type BrowserShare = { browser: Browser; percentage: number };

/** With fewer visits, a share could point to a single person. */
export const MIN_BROWSER_VISITS = 5;

/**
 * Reduces a user agent to the name of a popular browser, without its version.
 * Rare browsers and browsers built into apps are "other", so they do not single anyone out.
 */
export function detectBrowser(userAgent: string | null): Browser | null {
  if (!userAgent || isAutomated(userAgent) || !/^mozilla|^opera/i.test(userAgent)) return null;

  if (/; wv\)|FBAN|FBAV|Instagram|YaBrowser|Vivaldi|UCBrowser|DuckDuckGo/i.test(userAgent)) return "other";
  if (/Edg(e|A|iOS)?\//.test(userAgent)) return "edge";
  if (/OPR\/|OPT\/|OPiOS\/|Opera/.test(userAgent)) return "opera";
  if (/SamsungBrowser\//.test(userAgent)) return "samsung";
  if (/Firefox\/|FxiOS\//.test(userAgent)) return "firefox";
  if (/Chrome\/|CriOS\//.test(userAgent)) return "chrome";
  if (/Version\/.*Safari\//.test(userAgent)) return "safari";
  return "other";
}

/** Shares from the largest, or null while there are too few visits to stay anonymous. */
export function toBrowserShares(counts: BrowserCounts): BrowserShare[] | null {
  const visits = BROWSERS.map((browser) => counts[browser]);
  if (visits.reduce((sum, count) => sum + count, 0) < MIN_BROWSER_VISITS) return null;

  const percentages = toPercentages(visits);
  return BROWSERS.map((browser, index) => ({ browser, percentage: percentages[index] }))
    .filter(({ browser }) => counts[browser] > 0)
    .sort((a, b) => Number(a.browser === "other") - Number(b.browser === "other") || b.percentage - a.percentage);
}
