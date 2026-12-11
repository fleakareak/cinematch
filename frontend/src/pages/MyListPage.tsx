import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Bookmark,
  ChevronDown,
  Clock3,
  Compass,
  Film,
  History,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import type { WatchHistoryItem } from "../lib/types";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { formatRuntime, relativeDate } from "../lib/utils";
import { EmptyState, ErrorState, PageLoader } from "../components/States";
import { Poster } from "../components/Poster";

function HistoryRow({ item }: { item: WatchHistoryItem }) {
  const { removeWatched, isPending } = useLibraryActions();
  const movie = item.movie;
  return (
    <article className="group flex gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 transition hover:border-white/[0.11] hover:bg-white/[0.035]">
      <Link
        to={`/movie/${movie.id}`}
        className="relative h-[144px] w-[96px] shrink-0 overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.06]"
      >
        <Poster movie={movie} className="transition duration-500 group-hover:scale-105" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition group-hover:opacity-100" />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col py-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              to={`/movie/${movie.id}`}
              className="line-clamp-1 font-display text-base font-semibold text-zinc-100 transition hover:text-ember-300"
            >
              {movie.title}
            </Link>
            <p className="mt-0.5 text-[10px] text-zinc-600">
              {movie.release_year} · {formatRuntime(movie.runtime)} · {movie.genres.slice(0, 2).join(" / ")}
            </p>
          </div>
          <button
            onClick={() => removeWatched(movie.id)}
            disabled={isPending(`watch-${movie.id}`)}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-600 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-40"
            aria-label={`Remove ${movie.title} from watch history`}
            title="Remove from watch history"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-zinc-500">
          {movie.overview}
        </p>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 text-[9px] text-zinc-600">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/[0.04] px-2 py-1">
            <Clock3 className="h-2.5 w-2.5" /> Watched {relativeDate(item.watched_at).toLowerCase()}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-amber-400/90">
            <Star className="h-2.5 w-2.5 fill-current" /> {movie.vote_average.toFixed(1)}
          </span>
          {movie.user_rating ? (
            <span className="rounded bg-ember-500/10 px-2 py-1 font-semibold text-ember-300">
              You rated {movie.user_rating}/5
            </span>
          ) : (
            <Link to={`/movie/${movie.id}`} className="text-zinc-500 underline-offset-2 hover:text-ember-300 hover:underline">
              Add your rating →
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

export function MyListPage() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"recent" | "rating" | "title">("recent");
  const query = useQuery({
    queryKey: ["history"],
    queryFn: api.watch.list,
  });

  const items = useMemo(() => {
    const source = query.data ?? [];
    const filtered = source.filter((item) =>
      item.movie.title.toLowerCase().includes(search.toLowerCase().trim()),
    );
    return [...filtered].sort((a, b) => {
      if (sort === "rating") return b.movie.vote_average - a.movie.vote_average;
      if (sort === "title") return a.movie.title.localeCompare(b.movie.title);
      return new Date(b.watched_at).getTime() - new Date(a.watched_at).getTime();
    });
  }, [query.data, search, sort]);

  const genreCounts = useMemo(() => {
    const counts = new Map<string, number>();
    (query.data ?? []).forEach((item) =>
      item.movie.genres.forEach((genre) => counts.set(genre, (counts.get(genre) ?? 0) + 1)),
    );
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [query.data]);

  const total = query.data?.length ?? 0;
  const average =
    total > 0
      ? ((query.data ?? []).reduce((sum, item) => sum + item.movie.vote_average, 0) / total).toFixed(1)
      : "—";
  const topGenre = genreCounts[0]?.[0] ?? "—";
  const ratedCount = (query.data ?? []).filter((item) => item.movie.user_rating).length;

  if (query.isLoading) return <PageLoader label="Opening your watch history" />;
  if (query.isError) {
    return (
      <ErrorState
        message={query.error instanceof Error ? query.error.message : "Watch history unavailable."}
        onRetry={() => query.refetch()}
      />
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="mb-7">
        <p className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.28em] text-ember-400">
          <History className="h-3 w-3" /> Your screening log
        </p>
        <h1 className="font-display text-[32px] font-bold tracking-[-0.04em] text-white sm:text-[38px]">
          My List
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-zinc-500">
          Every film you mark as watched appears here and is automatically filtered out of
          your recommendations. Remove a title to rediscover it.
        </p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search your watch history..."
                className="h-10 w-full rounded-xl border border-white/[0.07] bg-white/[0.025] pl-10 pr-9 text-xs text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-ember-500/30 focus:bg-white/[0.04]"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 hover:text-white"
                  aria-label="Clear history search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="relative">
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as typeof sort)}
                className="h-10 w-full appearance-none rounded-xl border border-white/[0.07] bg-ink-900/70 pl-3 pr-9 text-[11px] text-zinc-400 outline-none sm:w-auto"
                aria-label="Sort watch history"
              >
                <option value="recent">Recently watched</option>
                <option value="rating">Highest rated</option>
                <option value="title">Title A–Z</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-600" />
            </div>
          </div>

          {total === 0 ? (
            <EmptyState
              title="Your watch history is empty"
              description="Mark a film as watched from any card or detail page, and it will be logged here while being excluded from future recommendations."
              icon={<Bookmark className="h-6 w-6" />}
              action={
                <Link to="/discover" className="btn-primary">
                  <Compass className="h-4 w-4" /> Find films to watch
                </Link>
              }
            />
          ) : items.length === 0 ? (
            <EmptyState
              title="No films match your search"
              description={`Nothing in your history matches "${search}". Try another title.`}
              action={
                <button onClick={() => setSearch("")} className="btn-secondary">
                  Clear search
                </button>
              }
            />
          ) : (
            <div className="grid gap-3">
              {items.map((item) => (
                <HistoryRow key={item.movie.id} item={item} />
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-ember-500/[0.09] to-white/[0.015] p-5">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ember-300">
                History insights
              </span>
              <Film className="h-4 w-4 text-ember-400" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <p className="font-display text-2xl font-bold text-white">{total}</p>
                <p className="text-[8px] uppercase tracking-wider text-zinc-600">Films watched</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-white">{average}</p>
                <p className="text-[8px] uppercase tracking-wider text-zinc-600">Avg. audience score</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-white">{ratedCount}</p>
                <p className="text-[8px] uppercase tracking-wider text-zinc-600">Personal ratings</p>
              </div>
              <div>
                <p className="truncate font-display text-lg font-bold leading-8 text-white">{topGenre}</p>
                <p className="text-[8px] uppercase tracking-wider text-zinc-600">Top genre</p>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5">
            <h3 className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-500">
              Your watch mix
            </h3>
            {genreCounts.length ? (
              <div className="mt-3.5 space-y-3">
                {genreCounts.map(([genre, count], index) => (
                  <div key={genre}>
                    <div className="mb-1 flex items-center justify-between text-[9px]">
                      <span className="text-zinc-500">{genre}</span>
                      <span className="text-zinc-600">{count}</span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-white/[0.05]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-ember-600 to-ember-300"
                        style={{
                          width: `${(count / (genreCounts[0]?.[1] || 1)) * 100}%`,
                          opacity: 1 - index * 0.12,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
                Watch a few films to see your genre mix.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
            <p className="flex items-center gap-2 text-[10px] font-semibold text-zinc-300">
              <Clock3 className="h-3.5 w-3.5 text-emerald-400" />
              History is a filter
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
              Watched titles are excluded from recommendations by default. Ratings you leave
              still train the engine, so your history makes future picks smarter.
            </p>
            <Link
              to="/preferences"
              className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-ember-300 transition hover:text-ember-200"
            >
              Update taste profile <span aria-hidden>→</span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
