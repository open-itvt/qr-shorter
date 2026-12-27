export type ThemeMode = "light" | "dark" | "auto";
export type ContrastMode = "default" | "high" | "extra";
export type FontMode = "default" | "readable" | "serif";

export type Preferences = {
  theme: ThemeMode;
  contrast: ContrastMode;
  font: FontMode;
  fontSize: number;
  redirectScreen: boolean;
  /** Derived from `theme` and the system setting; not stored. */
  isDark: boolean;
};

export const MIN_FONT_SIZE = 80;
export const MAX_FONT_SIZE = 200;
export const FONT_SIZE_STEP = 10;

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "auto",
  contrast: "default",
  font: "default",
  fontSize: 100,
  redirectScreen: true,
  isDark: false,
};

const STORAGE_KEYS = {
  theme: "theme",
  contrast: "contrast-mode",
  font: "font-mode",
  fontSize: "font-size",
  redirectScreen: "redirect-notifications",
} as const;

type StoredPreferences = Omit<Preferences, "isDark">;

const listeners = new Set<() => void>();
let snapshot: Preferences | null = null;

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function oneOf<T extends string>(value: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function resolveDark(theme: ThemeMode): boolean {
  return theme === "dark" || (theme === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

function readPreferences(): Preferences {
  const theme = oneOf(readStorage(STORAGE_KEYS.theme), ["light", "dark", "auto"], "auto");
  const systemContrast = window.matchMedia("(prefers-contrast: more)").matches ? "high" : "default";
  const fontSize = Number(readStorage(STORAGE_KEYS.fontSize));

  return {
    theme,
    contrast: oneOf(readStorage(STORAGE_KEYS.contrast), ["default", "high", "extra"], systemContrast),
    font: oneOf(readStorage(STORAGE_KEYS.font), ["default", "readable", "serif"], "default"),
    fontSize: fontSize >= MIN_FONT_SIZE && fontSize <= MAX_FONT_SIZE ? fontSize : 100,
    redirectScreen: readStorage(STORAGE_KEYS.redirectScreen) !== "false",
    isDark: resolveDark(theme),
  };
}

function setOrRemove(element: Element, name: string, value: string) {
  if (value === "default") {
    element.removeAttribute(name);
  } else {
    element.setAttribute(name, value);
  }
}

function applyPreferences({ isDark, contrast, font, fontSize }: Preferences) {
  const root = document.documentElement;
  root.classList.toggle("dark", isDark);
  setOrRemove(root, "data-contrast", contrast);
  setOrRemove(root, "data-font", font);
  root.style.fontSize = fontSize === 100 ? "" : `${fontSize}%`;
}

function refresh() {
  snapshot = readPreferences();
  applyPreferences(snapshot);
  listeners.forEach((listener) => listener());
}

export function getPreferences(): Preferences {
  snapshot ??= readPreferences();
  return snapshot;
}

export function getServerPreferences(): Preferences {
  return DEFAULT_PREFERENCES;
}

export function subscribeToPreferences(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener("storage", refresh);
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", refresh);
    window.matchMedia("(prefers-contrast: more)").addEventListener("change", refresh);
  }
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", refresh);
      window.matchMedia("(prefers-color-scheme: dark)").removeEventListener("change", refresh);
      window.matchMedia("(prefers-contrast: more)").removeEventListener("change", refresh);
    }
  };
}

export function setPreferences(changes: Partial<StoredPreferences>) {
  const next = { ...changes };
  if (next.fontSize !== undefined) {
    next.fontSize = Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, next.fontSize));
  }

  try {
    for (const [name, value] of Object.entries(next)) {
      localStorage.setItem(STORAGE_KEYS[name as keyof StoredPreferences], String(value));
    }
    refresh();
  } catch {
    // Storage is blocked: keep the choice for this page view only.
    snapshot = { ...getPreferences(), ...next };
    snapshot.isDark = resolveDark(snapshot.theme);
    applyPreferences(snapshot);
    listeners.forEach((listener) => listener());
  }
}

export function resetPreferences() {
  setPreferences({ theme: "auto", contrast: "default", font: "default", fontSize: 100, redirectScreen: true });
}

/** Runs before first paint, so a saved theme or text size never flashes. Mirrors readPreferences. */
export const PREFERENCES_SCRIPT = `(function(){try{
var r=document.documentElement,g=function(k){return localStorage.getItem(k)},m=function(q){return matchMedia(q).matches};
var t=g("theme"),c=g("contrast-mode"),f=g("font-mode"),s=Number(g("font-size"));
if(t==="dark"||(t!=="light"&&m("(prefers-color-scheme: dark)")))r.classList.add("dark");
if(c!=="default"&&c!=="high"&&c!=="extra")c=m("(prefers-contrast: more)")?"high":"default";
if(c!=="default")r.setAttribute("data-contrast",c);
if(f==="readable"||f==="serif")r.setAttribute("data-font",f);
if(s>=${MIN_FONT_SIZE}&&s<=${MAX_FONT_SIZE}&&s!==100)r.style.fontSize=s+"%";
if(g("redirect-notifications")==="false")r.setAttribute("data-skip-redirect-screen","");
}catch(e){}})()`;
