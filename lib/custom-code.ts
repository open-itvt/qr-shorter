const CODE_PATTERN = /^[A-Za-z0-9_-]{5,30}$/;

/** First path segments used by the app. A link with such a code would open an app page instead. */
const RESERVED_CODES = new Set(["_next", "_not-found", "history", "privacy", "redirect", "stats"]);

export function isValidCode(code: string): boolean {
  return CODE_PATTERN.test(code);
}

export function isReservedCode(code: string): boolean {
  return RESERVED_CODES.has(code.toLowerCase());
}
