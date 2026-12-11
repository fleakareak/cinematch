import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import {
  ChevronDown,
  Film,
  FilterX,
  Loader2,
  Search,
  SlidersHorizontal,
  Star,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import type { MovieFilters } from "../lib/types";
import { useDebounce } from "../hooks/useDebounce";
import { CardSkeleton, EmptyState, ErrorState } from "../components/States";
import { MovieCard } from "../components/MovieCard";
import { cn } from "../lib/utils";

const SORTS = [
  { value: "popularity", label: "Most popular" },
  { value: "rating", label: "Highest rated" },
  { value: "release_date", label: "Newest first" },
  { value: "title", label: "A → Z" },
] as const;

const YEARS = Array.from({ length: 57 }, (_, index) => 2026 - index);

export function DiscoverPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  const [search, setSearch] = useState(initialSearch);
  const debouncedSearch = useDebounce(search, 350);
  const [selectedGenres, setSelectedGenres] = useState<string[]>(() =>
    searchParams
      .getAll("genre")
      .flatMap((value) => value.split(","))
      .map((value) => value.trim())
      .filter(Boolean),
  );
  const [yearFrom, setYearFrom] = useState<number | "">("");
  const [yearTo, setYearTo] = useState<number | "">("");
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<(typeof SORTS)[number]["value"]>(
    (searchParams.get("sort") as MovieFilters["sort"]) || "popularity",
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    const nextSearch = searchParams.get("search") ?? "";
    setSearch((current) => (current === nextSearch ? current : nextSearch));
    const nextSort = searchParams.get("sort");
    if (nextSort && SORTS.some((option) => option.value === nextSort)) {
      setSort(nextSort as (typeof SORTS)[number]["value"]);
    }
  }, [searchParams]);

  const genresQuery = useQuery({
    queryKey: ["genres"],
    queryFn: api.movies.genres,
    staleTime: Infinity,
  });

  const filters = useMemo<MovieFilters>(
    () => ({
      search: debouncedSearch.trim() || undefined,
      genres: selectedGenres.length ? selectedGenres : undefined,
      year_from: yearFrom || undefined,
      year_to: yearTo || undefined,
      min_rating: minRating || undefined,
      sort,
    }),
    [debouncedSearch, selectedGenres, yearFrom, yearTo, minRating, sort],
  );

  const query = useInfiniteQuery({
    queryKey: ["movies", filters],
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api.movies.list({ ...filters, limit: 24, offset: pageParam }),
    getNextPageParam: (lastPage, allPages) => {
      const loaded = allPages.reduce((sum, page) => sum + page.items.length, 0);
      return loaded < lastPage.total ? loaded : undefined;
    },
    staleTime: 60_000,
  });

  const movies = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  const activeFilterCount =
    selectedGenres.length +
    (yearFrom ? 1 : 0) +
    (yearTo ? 1 : 0) +
    (minRating ? 1 : 0);

  const toggleGenre = (name: string) => {
    setSelectedGenres((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );
  };

  const resetFilters = () => {
    setSelectedGenres([]);
    setYearFrom("");
    setYearTo("");
    setMinRating(0);
    setSearch("");
    setSort("popularity");
    setSearchParams({}, { replace: true });
  };

  const applySort = (value: (typeof SORTS)[number]["value"]) => {
    setSort(value);
    const next = new URLSearchParams(searchParams);
    if (value === "popularity") next.delete("sort");
    else next.set("sort", value);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-7 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.28em] text-ember-400">
            The full catalogue
          </p>
          <h1 className="font-display text-[32px] font-bold tracking-[-0.04em] text-white sm:text-[38px]">
            Explore great cinema
          </h1>
          <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-zinc-500">
            Search all 75 films, filter by genre, release era and audience score, or
            sort the library to match your mood.
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/[0.06] bg-white/[0.025] px-3 py-1.5 text-[10px] text-zinc-500">
          <Film className="h-3.5 w-3.5 text-ember-400" />
          {total} titles in view
        </span>
      </div>

      <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by title..."
              className="h-11 w-full rounded-xl border border-white/[0.07] bg-ink-900/60 pl-10 pr-10 text-xs text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-ember-500/30 focus:ring-4 focus:ring-ember-500/[0.06]"
              aria-label="Search movies by title"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-600 transition hover:text-white"
                aria-label="Clear search"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setFiltersOpen((value) => !value)}
              className={cn(
                "relative flex h-11 items-center gap-2 rounded-xl border px-4 text-xs font-medium transition",
                filtersOpen || activeFilterCount
                  ? "border-ember-500/30 bg-ember-500/[0.08] text-ember-200"
                  : "border-white/[0.07] bg-ink-900/60 text-zinc-400 hover:border-white/15 hover:text-white",
              )}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-ember-500 px-1 text-[8px] font-bold text-black">
                  {activeFilterCount}
                </span>
              )}
            </button>
            <div className="relative">
              <select
                value={sort}
                onChange={(event) =>
                  applySort(event.target.value as (typeof SORTS)[number]["value"])
                }
                className="h-11 appearance-none rounded-xl border border-white/[0.07] bg-ink-900/60 pl-3 pr-9 text-xs text-zinc-300 outline-none transition hover:border-white/15 focus:border-ember-500/30"
                aria-label="Sort movies"
              >
                {SORTS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            </div>
          </div>
        </div>

        <div className="mt-4 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <button
            onClick={() => setSelectedGenres([])}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-medium transition",
              selectedGenres.length === 0
                ? "border-white/15 bg-white text-black"
                : "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:text-white",
            )}
          >
            All genres
          </button>
          {(genresQuery.data ?? []).map((genre) => {
            const active = selectedGenres.includes(genre.name);
            return (
              <button
                key={genre.id}
                onClick={() => toggleGenre(genre.name)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-medium transition",
                  active
                    ? "border-ember-400/40 bg-ember-500/15 text-ember-200"
                    : "border-white/[0.06] bg-white/[0.02] text-zinc-500 hover:border-white/15 hover:text-white",
                )}
              >
                {genre.name}
              </button>
            );
          })}
        </div>

        {filtersOpen && (
          <div className="mt-4 grid animate-fade-in gap-4 border-t border-white/[0.06] pt-4 sm:grid-cols-[1fr_1fr_1.5fr_auto] sm:items-end">
            <div>
              <label className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                From year
              </label>
              <select
                value={yearFrom}
                onChange={(event) =>
                  setYearFrom(event.target.value ? Number(event.target.value) : "")
                }
                className="select-field"
              >
                <option value="">Any year</option>
                {YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                To year
              </label>
              <select
                value={yearTo}
                onChange={(event) =>
                  setYearTo(event.target.value ? Number(event.target.value) : "")
                }
                className="select-field"
              >
                <option value="">Any year</option>
                {YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-600">
                  Minimum audience score
                </label>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-400">
                  <Star className="h-3 w-3 fill-current" />
                  {minRating ? minRating.toFixed(1) : "Any"}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={9}
                step={0.5}
                value={minRating}
                onChange={(event) => setMinRating(Number(event.target.value))}
                className="range-field"
                aria-label="Minimum audience rating"
              />
            </div>
            <button onClick={resetFilters} className="btn-secondary !h-10">
              <FilterX className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        )}

        {(activeFilterCount > 0 || debouncedSearch) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.05] pt-3">
            <span className="text-[9px] uppercase tracking-wider text-zinc-600">Active:</span>
            {debouncedSearch && (
              <button
                onClick={() => setSearch("")}
                className="flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-[9px] text-zinc-400 hover:text-white"
              >
                "{debouncedSearch}" <X className="h-2.5 w-2.5" />
              </button>
            )}
            {selectedGenres.map((genre) => (
              <button
                key={genre}
                onClick={() => toggleGenre(genre)}
                className="flex items-center gap-1 rounded-md bg-ember-500/10 px-2 py-1 text-[9px] text-ember-300 hover:bg-ember-500/20"
              >
                {genre} <X className="h-2.5 w-2.5" />
              </button>
            ))}
            {yearFrom && (
              <button
                onClick={() => setYearFrom("")}
                className="flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-[9px] text-zinc-400 hover:text-white"
              >
                From {yearFrom} <X className="h-2.5 w-2.5" />
              </button>
            )}
            {yearTo && (
              <button
                onClick={() => setYearTo("")}
                className="flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-[9px] text-zinc-400 hover:text-white"
              >
                Until {yearTo} <X className="h-2.5 w-2.5" />
              </button>
            )}
            {minRating > 0 && (
              <button
                onClick={() => setMinRating(0)}
                className="flex items-center gap-1 rounded-md bg-white/[0.05] px-2 py-1 text-[9px] text-zinc-400 hover:text-white"
              >
                ★ {minRating}+ <X className="h-2.5 w-2.5" />
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-7">
        {query.isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, index) => (
              <CardSkeleton key={index} />
            ))}
          </div>
        ) : query.isError ? (
          <ErrorState
            message={query.error instanceof Error ? query.error.message : "Could not load films."}
            onRetry={() => query.refetch()}
          />
        ) : movies.length === 0 ? (
          <EmptyState
            title="No films match this cut"
            description="Try widening the year range, clearing a genre, or searching for another title."
            action={
              <button onClick={resetFilters} className="btn-secondary">
                <FilterX className="h-4 w-4" /> Clear all filters
              </button>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
              {movies.map((movie) => (
                <MovieCard key={movie.id} movie={movie} />
              ))}
            </div>
            <div className="mt-9 flex flex-col items-center gap-3">
              {query.hasNextPage && (
                <button
                  onClick={() => query.fetchNextPage()}
                  disabled={query.isFetchingNextPage}
                  className="btn-secondary"
                >
                  {query.isFetchingNextPage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                  {query.isFetchingNextPage ? "Loading..." : "Load more films"}
                </button>
              )}
              <p className="text-[10px] text-zinc-600">
                Showing {movies.length} of {total} films
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
