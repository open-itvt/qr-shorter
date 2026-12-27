"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** The address that led to the 404. Only the browser knows it, so it appears after hydration. */
export default function RequestedAddress() {
  const address = useSyncExternalStore(
    subscribe,
    () => window.location.host + window.location.pathname,
    () => null,
  );

  return (
    <p className="mt-5 line-clamp-3 min-h-11 max-w-full rounded-3xl bg-track px-[1.125rem] py-2.5 text-[0.9375rem] font-semibold wrap-anywhere">
      {address ?? "\u00a0"}
    </p>
  );
}
