import type { ReactNode } from "react";
import { AlertTriangle, Film, RefreshCw, Sparkles } from "lucide-react";
import { Logo } from "./Logo";

export function PageLoader({ label = "Preparing your screening room" }: { label?: string }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-5">
      <div className="relative">
        <div className="h-16 w-16 animate-spin rounded-full border-2 border-white/5 border-t-ember-500" />
        <Film className="absolute inset-0 m-auto h-6 w-6 text-ember-400" />
      </div>
      <p className="text-sm text-zinc-500">{label}...</p>
    </div>
  );
}

export function FullScreenLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-ink-950">
      <Logo />
      <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/10 border-t-ember-500" />
    </div>
  );
}

export function ErrorState({
  message = "We could not load this content.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02] p-10 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-500/10">
        <AlertTriangle className="h-5 w-5 text-red-400" />
      </span>
      <h3 className="font-display text-lg font-semibold text-white">A brief intermission</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-500">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="btn-secondary mt-5">
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] p-8 text-center">
      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-ember-500/10 text-ember-400">
        {icon ?? <Sparkles className="h-6 w-6" />}
      </span>
      <h3 className="font-display text-lg font-semibold text-white">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="aspect-[2/3] rounded-xl bg-white/[0.055]" />
      <div className="mt-3 h-3 w-3/4 rounded bg-white/[0.06]" />
      <div className="mt-2 h-2.5 w-1/2 rounded bg-white/[0.04]" />
    </div>
  );
}

export function RowSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {Array.from({ length: count }).map((_, index) => (
        <CardSkeleton key={index} />
      ))}
    </div>
  );
}
