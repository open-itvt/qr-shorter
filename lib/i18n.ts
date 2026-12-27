import en from "@/locales/en.json";
import pl from "@/locales/pl.json";

export type Lang = "pl" | "en";
export type Dictionary = typeof pl;
export type PluralForms = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export const LANGUAGE_COOKIE = "site-language";

const dictionaries: Record<Lang, Dictionary> = { pl, en };

export function isLang(value: unknown): value is Lang {
  return value === "pl" || value === "en";
}

export function getDictionary(lang: Lang): Dictionary {
  return dictionaries[lang];
}

export function plural(lang: Lang, count: number, forms: PluralForms): string {
  return (forms[new Intl.PluralRules(lang).select(count)] ?? forms.other).replace("{count}", String(count));
}

/** Drops the scheme and a lone trailing slash, for showing a URL to people. */
export function displayUrl(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/^([^/?#]+)\/$/, "$1");
}
