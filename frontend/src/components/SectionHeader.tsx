import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";

export function SectionHeader({
  kicker,
  title,
  subtitle,
  actionLabel,
  actionTo,
  children,
}: {
  kicker?: string;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  actionTo?: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4">
      <div>
        {kicker && (
          <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.26em] text-ember-400">
            {kicker}
          </p>
        )}
        <h2 className="font-display text-xl font-bold tracking-tight text-white sm:text-2xl">
          {title}
        </h2>
        {subtitle && <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-500">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="hidden items-center gap-1.5 text-xs font-semibold text-zinc-400 transition hover:text-white sm:flex"
          >
            {actionLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </div>
  );
}
