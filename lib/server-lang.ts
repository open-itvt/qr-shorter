import { cookies, headers } from "next/headers";
import { isLang, LANGUAGE_COOKIE, type Lang } from "@/lib/i18n";

/** The saved choice, else the browser's first language, else English. */
export async function getServerLang(): Promise<Lang> {
  const saved = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  if (isLang(saved)) {
    return saved;
  }

  const preferred = (await headers()).get("accept-language")?.trim().toLowerCase();
  return preferred?.startsWith("pl") ? "pl" : "en";
}
