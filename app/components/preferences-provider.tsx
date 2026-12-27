"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import { getDictionary, type Dictionary, type Lang } from "@/lib/i18n";
import {
  getPreferences,
  getServerPreferences,
  subscribeToPreferences,
  type Preferences,
} from "@/lib/preferences";

const LanguageContext = createContext<Lang>("en");

export function LanguageProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LanguageContext value={lang}>{children}</LanguageContext>;
}

export function useLanguage(): { lang: Lang; t: Dictionary } {
  const lang = useContext(LanguageContext);
  return { lang, t: getDictionary(lang) };
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(subscribeToPreferences, getPreferences, getServerPreferences);
}
