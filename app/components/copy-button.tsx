"use client";

import { useEffect, useRef, useState } from "react";
import { CheckIcon, CopyIcon } from "@/app/components/icons";
import { useLanguage } from "@/app/components/preferences-provider";

type CopyStatus = "idle" | "copied" | "failed";

export function useCopy(value: string): { status: CopyStatus; copy: () => Promise<void> } {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStatus("idle"), 2000);
  };

  return { status, copy };
}

type CopyButtonProps = {
  value: string;
  label?: string;
  className?: string;
};

export default function CopyButton({ value, label, className = "btn-primary" }: CopyButtonProps) {
  const { t } = useLanguage();
  const { status, copy } = useCopy(value);
  const text = status === "copied" ? t.copy.copied : status === "failed" ? t.copy.failed : (label ?? t.copy.link);

  return (
    <button type="button" onClick={copy} className={className}>
      {status === "copied" ? <CheckIcon className="size-[18px]" /> : <CopyIcon className="size-[18px]" />}
      <span aria-live="polite">{text}</span>
    </button>
  );
}
