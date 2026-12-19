"use client";

import { cn } from "@/utils/cn";

/** Waist sizes are stored in entry order ("30,32,34,36,28,38"); show them ascending. */
function ordered(sizes: string[]): string[] {
  return sizes.every((s) => /^\d+$/.test(s)) ? [...sizes].sort((a, b) => Number(a) - Number(b)) : sizes;
}

/** A compact row of size chips for Shop the Look. */
export function SizePicker({
  sizes,
  value,
  error,
  onChange,
  label,
  className,
  layout = "row",
}: {
  sizes: string[];
  value?: string;
  error?: boolean;
  onChange: (size: string) => void;
  label: string;
  className?: string;
  /**
   * "row": chips in one line, for wide spaces. "grid": three equal columns,
   * so every card in a look lines its sizes up the same way.
   */
  layout?: "row" | "grid";
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn(layout === "grid" ? "grid grid-cols-3 gap-1.5" : "flex flex-wrap gap-1.5", className)}>
      {ordered(sizes).map((s) => (
        <button
          key={s}
          type="button"
          role="radio"
          aria-checked={value === s}
          onClick={() => onChange(s)}
          className={cn(
            "grid h-8 place-items-center rounded-sm border px-1.5 text-xs tabular-nums transition-colors",
            layout === "grid" ? "w-full" : "min-w-9",
            value === s
              ? "border-ink bg-ink text-white"
              : error
                ? "border-accent text-ink"
                : "border-line text-ink hover:border-ink",
          )}
        >
          {s}
        </button>
      ))}
    </div>
  );
}
