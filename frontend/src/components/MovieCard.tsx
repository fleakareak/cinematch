import { Link } from "react-router-dom";
import { Bookmark, Check, Eye, MoreHorizontal, Sparkles, Star } from "lucide-react";
import type { Movie } from "../lib/types";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { Poster } from "./Poster";
import { cn, compactNumber } from "../lib/utils";

export function MatchBadge({ score, className }: { score: number; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-emerald-300/20 bg-black/65 px-2 py-1 text-[10px] font-bold text-emerald-300 backdrop-blur-md",
        className,
      )}
    >
      <Sparkles className="h-3 w-3" />
      {score}% match
    </span>
  );
}

export function MovieCard({
  movie,
  matchScore,
  reason,
  rank,
  className,
}: {
  movie: Movie;
  matchScore?: number;
  reason?: string;
  rank?: number;
  className?: string;
}) {
  const { markWatched, removeWatched, isPending } = useLibraryActions();
  const watchPending = isPending(`watch-${movie.id}`);

  return (
    <article className={cn("group/card min-w-0", className)}>
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-ink-800 shadow-card ring-1 ring-white/[0.06] transition duration-300 group-hover/card:-translate-y-1 group-hover/card:ring-white/15">
        <Link to={`/movie/${movie.id}`} aria-label={`View ${movie.title}`}>
          <Poster
            movie={movie}
            className="transition duration-700 ease-out group-hover/card:scale-[1.045]"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/0 to-black/20 opacity-60 transition group-hover/card:opacity-100" />
        </Link>

        {rank !== undefined ? (
          <span className="pointer-events-none absolute -left-1 bottom-2 font-display text-[5.5rem] font-black leading-none text-white drop-shadow-[0_3px_12px_rgba(0,0,0,.7)] [-webkit-text-stroke:2px_rgba(255,255,255,.18)]">
            {rank}
          </span>
        ) : null}

        {matchScore !== undefined ? (
          <MatchBadge score={matchScore} className="absolute left-2.5 top-2.5" />
        ) : null}

        {movie.user_rating ? (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-1 text-[10px] font-bold text-amber-300 backdrop-blur-md">
            <Star className="h-3 w-3 fill-current" /> {movie.user_rating}
          </span>
        ) : movie.watched ? (
          <span className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-emerald-400 backdrop-blur-md">
            <Check className="h-3.5 w-3.5" />
          </span>
        ) : null}

        <div className="absolute inset-x-0 bottom-0 translate-y-2 p-2.5 opacity-100 transition duration-300 md:pointer-events-none md:opacity-0 md:group-hover/card:pointer-events-auto md:group-hover/card:translate-y-0 md:group-hover/card:opacity-100">
          <div className="flex items-center gap-1.5">
            <Link
              to={`/movie/${movie.id}`}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-2 py-2 text-[11px] font-bold text-black transition hover:bg-ember-100"
            >
              <Eye className="h-3.5 w-3.5" />
              Details
            </Link>
            <button
              onClick={() =>
                movie.watched ? removeWatched(movie.id) : markWatched(movie.id)
              }
              disabled={watchPending}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-black/65 backdrop-blur-md transition hover:border-white/30 hover:bg-black/85 disabled:opacity-50",
                movie.watched ? "text-emerald-400" : "text-white",
              )}
              aria-label={movie.watched ? "Remove from watch history" : "Mark as watched"}
              title={movie.watched ? "Remove from watch history" : "Mark as watched"}
            >
              {movie.watched ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-3 px-0.5">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/movie/${movie.id}`}
            className="line-clamp-1 font-display text-[14px] font-semibold tracking-tight text-zinc-100 transition hover:text-ember-300"
          >
            {movie.title}
          </Link>
          <span className="mt-0.5 inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-amber-400">
            <Star className="h-3 w-3 fill-current" />
            {movie.vote_average.toFixed(1)}
          </span>
        </div>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          {movie.release_year} · {movie.genres.slice(0, 2).join(" · ")}
          {movie.vote_count > 10000 ? ` · ${compactNumber(movie.vote_count)}` : ""}
        </p>
        {reason && (
          <p className="mt-1.5 line-clamp-2 min-h-[2.1rem] text-[10.5px] leading-snug text-zinc-500">
            <span className="mr-1 inline-block rounded bg-ember-500/10 px-1 py-0.5 text-[8px] font-bold uppercase tracking-wider text-ember-400">
              Why
            </span>
            {reason}
          </p>
        )}
      </div>
    </article>
  );
}

export function WatchlistCard({ movie }: { movie: Movie }) {
  const { removeWatched, isPending } = useLibraryActions();
  return (
    <article className="group relative flex gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3 transition hover:border-white/10 hover:bg-white/[0.04]">
      <Link
        to={`/movie/${movie.id}`}
        className="relative h-[126px] w-[84px] shrink-0 overflow-hidden rounded-lg bg-ink-800"
      >
        <Poster movie={movie} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col py-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={`/movie/${movie.id}`}
            className="line-clamp-1 font-display text-base font-semibold text-zinc-100 hover:text-ember-300"
          >
            {movie.title}
          </Link>
          <button
            onClick={() => removeWatched(movie.id)}
            disabled={isPending(`watch-${movie.id}`)}
            className="rounded-md p-1 text-zinc-600 transition hover:bg-white/5 hover:text-red-400 disabled:opacity-40"
            aria-label={`Remove ${movie.title} from watch history`}
            title="Remove from history"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
        <p className="text-[11px] text-zinc-500">
          {movie.release_year} · {movie.genres.slice(0, 2).join(" · ")}
        </p>
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-500">
          {movie.overview}
        </p>
        <div className="mt-auto flex items-center gap-2 pt-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400">
            <Star className="h-3 w-3 fill-current" /> {movie.vote_average.toFixed(1)}
          </span>
          {movie.user_rating && (
            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">
              You rated {movie.user_rating}/5
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
