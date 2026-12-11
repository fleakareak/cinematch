import { Link } from "react-router-dom";
import { Film } from "lucide-react";

export function Logo({ compact = false, to = "/" }: { compact?: boolean; to?: string }) {
  return (
    <Link to={to} className="group flex items-center gap-2.5" aria-label="CineMatch home">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-orange-400 to-ember-600 shadow-glow transition group-hover:scale-105">
        <Film className="h-5 w-5 text-black" strokeWidth={2.4} />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-ink-950 bg-emerald-400" />
      </span>
      {!compact && (
        <span className="font-display text-[19px] font-extrabold tracking-tight text-white">
          Cine<span className="text-ember-400">Match</span>
        </span>
      )}
    </Link>
  );
}
