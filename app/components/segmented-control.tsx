"use client";

type Option<T extends string> = {
  value: T;
  label: string;
  className?: string;
  lang?: string;
};

type SegmentedControlProps<T extends string> = {
  labelledBy: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
};

export default function SegmentedControl<T extends string>({
  labelledBy,
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  return (
    <div role="group" aria-labelledby={labelledBy} className="flex flex-wrap gap-1 rounded-[1.75rem] bg-track p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.lang}
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`min-h-11 min-w-fit flex-1 basis-0 rounded-full border px-2 text-sm font-semibold ${
              selected ? "border-primary bg-surface text-foreground" : "border-transparent text-muted hover:text-foreground"
            } ${option.className ?? ""}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
