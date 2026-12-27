"use client";

import { useSyncExternalStore } from "react";
import { useLanguage } from "@/app/components/preferences-provider";

const subscribe = () => () => {};

/** Shows a date in the visitor's time zone. The server cannot know it, so it renders UTC first. */
export default function LocalDate({ value }: { value: string }) {
  const { lang } = useLanguage();
  const format = (timeZone?: string) =>
    new Intl.DateTimeFormat(lang, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
  const text = useSyncExternalStore(subscribe, () => format(), () => format("UTC"));

  return <time dateTime={value}>{text}</time>;
}
