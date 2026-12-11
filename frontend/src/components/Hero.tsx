import { Link } from "react-router-dom";
import { Bookmark, Check, Info, Play, Sparkles, Star } from "lucide-react";
import type { Recommendation } from "../lib/types";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { formatRuntime } from "../lib/utils";
import { MatchBadge } from "./MovieCard";
import { Poster } from "./Poster";

export function Hero({ recommendation }: { recommendation: Recommendation }) {
  const { movie, match_score, reason } = recommendation;
  const { markWatched, removeWatched, isPending } = useLibraryActions();
  const pending = isPending(`watch-${movie.id}`);

  return (
    <section className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-ink-850 shadow-card">
      <div className="absolute inset-0">
        {movie.poster_url ? (
          <img
            src={movie.poster_url}
            alt=""
            aria-hidden="true"
            className="h-full w-full scale-110 object-cover object-center opacity-45 blur-[2px]"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-ember-900 via-ink-900 to-black" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/85 to-ink-950/20" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-transparent to-ink-950/20" />
        <div className="absolute -left-20 top-1/2 h-72 w-72 -translate-y-1/2 rounded-full bg-ember-600/10 blur-[90px]" />
      </div>

      <div className="relative grid min-h-[430px] gap-8 p-6 sm:p-8 md:grid-cols-[1fr_220px] md:items-end lg:min-h-[460px] lg:p-10 xl:grid-cols-[1fr_260px]">
        <div className="max-w-2xl self-center">
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ember-400/25 bg-ember-500/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-ember-300">
              <Sparkles className="h-3 w-3" />
              Top pick for you
            </span>
            <MatchBadge score={match_score} className="border-white/10 bg-white/[0.055] text-emerald-300" />
          </div>

          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-500">
            {movie.tagline || "Now streaming on CineMatch"}
          </p>
          <h1 className="max-w-xl font-display text-4xl font-extrabold leading-[0.95] tracking-[-0.035em] text-white sm:text-5xl lg:text-[58px]">
            {movie.title}
          </h1>

          <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-zinc-400">
            <span className="font-semibold text-zinc-300">{movie.release_year}</span>
            <span className="h-1 w-1 rounded-full bg-zinc-700" />
            <span>{formatRuntime(movie.runtime)}</span>
            <span className="h-1 w-1 rounded-full bg-zinc-700" />
            <span className="inline-flex items-center gap-1 font-semibold text-amber-400">
              <Star className="h-3 w-3 fill-current" /> {movie.vote_average.toFixed(1)}
            </span>
            <span className="h-1 w-1 rounded-full bg-zinc-700" />
            <span>{movie.genres.join(" · ")}</span>
          </div>

          <p className="mt-4 max-w-xl text-[13px] leading-relaxed text-zinc-400 line-clamp-3 sm:text-sm">
            {movie.overview}
          </p>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-white/[0.06] bg-white/[0.035] px-3.5 py-2.5 backdrop-blur-sm">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ember-400" />
            <p className="text-[11px] leading-relaxed text-zinc-400">{reason}</p>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2.5">
            <Link
              to={`/movie/${movie.id}`}
              className="btn-primary !bg-white !text-black hover:!bg-ember-100"
            >
              <Play className="h-4 w-4 fill-current" />
              View details
            </Link>
            <button
              onClick={() =>
                movie.watched ? removeWatched(movie.id) : markWatched(movie.id)
              }
              disabled={pending}
              className="btn-secondary"
            >
              {movie.watched ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
              {movie.watched ? "In your history" : "Mark as watched"}
            </button>
            <Link
              to={`/movie/${movie.id}`}
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.035] text-zinc-400 transition hover:border-white/20 hover:text-white sm:flex"
              aria-label="More about this movie"
            >
              <Info className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="hidden justify-self-end self-center md:block">
          <Link
            to={`/movie/${movie.id}`}
            className="group relative block w-[200px] overflow-hidden rounded-xl shadow-[0_30px_80px_-12px_rgba(0,0,0,.9)] ring-1 ring-white/15 transition duration-500 hover:-translate-y-1.5 hover:ring-white/25 xl:w-[232px]"
          >
            <div className="aspect-[2/3]">
              <Poster movie={movie} />
            </div>
            <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
            <span className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[9px] font-bold uppercase tracking-[0.18em] text-white/70">
              <span>Preview</span>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-black opacity-0 transition group-hover:opacity-100">
                <Play className="h-3 w-3 fill-current" />
              </span>
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}
