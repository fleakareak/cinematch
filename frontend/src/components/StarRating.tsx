import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "../lib/utils";

export function StarRating({
  value,
  onChange,
  size = "md",
  disabled = false,
  showValue = false,
}: {
  value: number | null;
  onChange?: (rating: number) => void;
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  showValue?: boolean;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const active = hovered ?? value ?? 0;
  const dimensions = { sm: "h-3.5 w-3.5", md: "h-5 w-5", lg: "h-7 w-7" }[size];
  const interactive = Boolean(onChange) && !disabled;

  return (
    <div className="flex items-center gap-2" onMouseLeave={() => setHovered(null)}>
      <div className="flex items-center gap-0.5" role={interactive ? "radiogroup" : undefined}>
        {[1, 2, 3, 4, 5].map((star) =>
          interactive ? (
            <button
              key={star}
              type="button"
              disabled={disabled}
              onClick={() => onChange?.(star)}
              onMouseEnter={() => setHovered(star)}
              className={cn(
                "rounded p-0.5 transition duration-150 hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-ember-400 disabled:opacity-50",
                star <= active ? "text-amber-400" : "text-zinc-700 hover:text-zinc-500",
              )}
              aria-label={`Rate ${star} out of 5 stars`}
              aria-checked={value === star}
              role="radio"
            >
              <Star className={dimensions} fill={star <= active ? "currentColor" : "none"} />
            </button>
          ) : (
            <Star
              key={star}
              className={cn(
                dimensions,
                star <= active ? "text-amber-400" : "text-zinc-700",
              )}
              fill={star <= active ? "currentColor" : "none"}
            />
          ),
        )}
      </div>
      {showValue && (
        <span className="text-xs font-semibold text-zinc-400">
          {value ? `${value}.0` : "Not rated"}
        </span>
      )}
    </div>
  );
}
