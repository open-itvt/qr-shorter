const HISTORY_KEY = "qr-history";
const HISTORY_LIMIT = 100;

export type HistoryItem = {
  publicId: string;
  code: string;
  url: string;
  createdAt: string;
  shortUrl: string;
  statsUrl: string;
  qrDownloadUrl: string;
  expiresAt?: string | null;
};

type NewLink = Omit<HistoryItem, "createdAt" | "qrDownloadUrl"> & { qrUrl: string };

/** The raw stored value: a stable snapshot for useSyncExternalStore. */
export function getStoredHistory(): string {
  try {
    return localStorage.getItem(HISTORY_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

export function parseHistory(stored: string): HistoryItem[] {
  try {
    const items: unknown = JSON.parse(stored);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export function subscribeToHistory(listener: () => void): () => void {
  window.addEventListener("storage", listener);
  return () => window.removeEventListener("storage", listener);
}

export function addToHistory({ publicId, code, url, shortUrl, statsUrl, qrUrl, expiresAt }: NewLink) {
  const item: HistoryItem = {
    publicId,
    code,
    url,
    createdAt: new Date().toISOString(),
    shortUrl,
    statsUrl,
    qrDownloadUrl: `${qrUrl}?format=jpg&download=1`,
    expiresAt,
  };

  try {
    const items = [item, ...parseHistory(getStoredHistory())].slice(0, HISTORY_LIMIT);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // History is a convenience: the link works without it.
  }
}
