import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  Check,
  Clapperboard,
  Clock3,
  ExternalLink,
  Play,
  Star,
  UserRound,
} from "lucide-react";
import { api } from "../lib/api";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { compactNumber, formatRuntime } from "../lib/utils";
import { ErrorState, PageLoader } from "../components/States";
import { MediaRow } from "../components/MediaRow";
import { MovieCard } from "../components/MovieCard";
import { Poster } from "../components/Poster";
import { SectionHeader } from "../components/SectionHeader";
import { StarRating } from "../components/StarRating";

export function MovieDetailPage() {
  const { id } = useParams();
  const movieId = Number(id);
  const navigate = useNavigate();
  const { markWatched, removeWatched, rateMovie, removeRating, isPending } =
    useLibraryActions();

  const movieQuery = useQuery({
    queryKey: ["movie", movieId],
    queryFn: () => api.movies.get(movieId),
    enabled: Number.isFinite(movieId),
  });
  const similarQuery = useQuery({
    queryKey: ["similar", movieId],
    queryFn: () => api.movies.similar(movieId, 10),
    enabled: Number.isFinite(movieId),
    staleTime: 60_000,
  });

  if (movieQuery.isLoading) return <PageLoader label="Loading film details" />;
  if (movieQuery.isError || !movieQuery.data) {
    return (
      <ErrorState
        message={
          movieQuery.error instanceof Error
            ? movieQuery.error.message
            : "This film could not be found."
        }
        onRetry={() => movieQuery.refetch()}
      />
    );
  }

  const movie = movieQuery.data;
  const watchPending = isPending(`watch-${movie.id}`);
  const ratingPending = isPending(`rate-${movie.id}`);

  return (
    <div className="animate-fade-in">
      <div className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-ink-850">
        <div className="absolute inset-0">
          {movie.poster_url && (
            <img
              src={movie.poster_url}
              alt=""
              aria-hidden
              className="h-full w-full scale-110 object-cover object-top opacity-30 blur-[3px]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/90 to-ink-950/30" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950 via-ink-950/20 to-transparent" />
        </div>

        <div className="relative p-5 sm:p-7 lg:p-9">
          <button
            onClick={() => navigate(-1)}
            className="mb-6 inline-flex items-center gap-2 text-[11px] font-medium text-zinc-500 transition hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back
          </button>

          <div className="grid gap-7 md:grid-cols-[190px_1fr] lg:grid-cols-[230px_1fr] lg:gap-10">
            <div className="mx-auto w-[180px] sm:w-[200px] md:mx-0 md:w-full">
              <div className="aspect-[2/3] overflow-hidden rounded-xl shadow-[0_30px_70px_-15px_rgba(0,0,0,.9)] ring-1 ring-white/15">
                <Poster movie={movie} priority />
              </div>
              <p className="mt-3 text-center text-[9px] uppercase tracking-[0.2em] text-zinc-600">
                CineMatch library · {movie.release_year}
              </p>
            </div>

            <div className="flex flex-col justify-center">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                {movie.genres.map((genre) => (
                  <Link
                    key={genre}
                    to={`/discover?genre=${encodeURIComponent(genre)}`}
                    className="rounded-full border border-white/[0.08] bg-white/[0.035] px-2.5 py-1 text-[9px] font-medium text-zinc-400 transition hover:border-white/20 hover:text-white"
                  >
                    {genre}
                  </Link>
                ))}
                {movie.watched && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/15 bg-emerald-400/[0.07] px-2.5 py-1 text-[9px] font-semibold text-emerald-300">
                    <Check className="h-2.5 w-2.5" /> Watched
                  </span>
                )}
              </div>

              <h1 className="max-w-3xl font-display text-4xl font-extrabold leading-[0.95] tracking-[-0.04em] text-white sm:text-5xl lg:text-[56px]">
                {movie.title}
              </h1>
              {movie.tagline && (
                <p className="mt-2.5 font-display text-sm italic text-zinc-500">"{movie.tagline}"</p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400/10 px-2 py-1 font-bold text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {movie.vote_average.toFixed(1)}
                  <span className="font-normal text-amber-500/70">/ 10</span>
                </span>
                <span>{compactNumber(movie.vote_count)} audience ratings</span>
                <span className="h-1 w-1 rounded-full bg-zinc-700" />
                <span className="inline-flex items-center gap-1">
                  <Clock3 className="h-3 w-3" /> {formatRuntime(movie.runtime)}
                </span>
                <span className="h-1 w-1 rounded-full bg-zinc-700" />
                <span>{movie.release_year}</span>
              </div>

              <p className="mt-5 max-w-2xl text-[13px] leading-[1.8] text-zinc-400">
                {movie.overview}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                <a
                  href={movie.trailer_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-primary"
                >
                  <Play className="h-4 w-4 fill-current" /> Watch trailer
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
                <button
                  onClick={() =>
                    movie.watched ? removeWatched(movie.id) : markWatched(movie.id)
                  }
                  disabled={watchPending}
                  className="btn-secondary"
                >
                  {movie.watched ? <Check className="h-4 w-4" /> : <Bookmark className="h-4 w-4" />}
                  {movie.watched ? "In watch history" : "Mark as watched"}
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-4 rounded-xl border border-white/[0.06] bg-black/20 p-3.5 backdrop-blur-sm">
                <div>
                  <p className="mb-1 text-[8px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                    {movie.user_rating ? "Your rating" : "Rate this film"}
                  </p>
                  <StarRating
                    value={movie.user_rating}
                    size="md"
                    disabled={ratingPending}
                    onChange={(rating) => rateMovie(movie.id, rating)}
                  />
                </div>
                {movie.user_rating && (
                  <button
                    onClick={() => removeRating(movie.id)}
                    disabled={ratingPending}
                    className="text-[9px] text-zinc-600 underline-offset-2 transition hover:text-red-400 hover:underline"
                  >
                    Clear rating
                  </button>
                )}
                <p className="ml-auto hidden text-[9px] text-zinc-600 sm:block">
                  Your rating trains the recommendation model instantly.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-5">
          <h3 className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-600">
            The story
          </h3>
          <p className="mt-2.5 text-[13px] leading-relaxed text-zinc-400">{movie.overview}</p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {movie.keywords.map((keyword) => (
              <span
                key={keyword}
                className="rounded-md border border-white/[0.05] bg-white/[0.025] px-2 py-1 text-[9px] text-zinc-600"
              >
                #{keyword}
              </span>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-1">
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-600">
              <Clapperboard className="h-3.5 w-3.5 text-ember-400" /> Directed by
            </div>
            <p className="mt-2 text-xs font-semibold text-zinc-300">{movie.director}</p>
            <div className="mt-3.5 border-t border-white/[0.06] pt-3.5">
              <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-600">
                <UserRound className="h-3.5 w-3.5 text-sky-400" /> Starring
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                {movie.cast.join(" · ")}
              </p>
            </div>
          </div>
          <div className="flex flex-col justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-600">
              Audience consensus
            </p>
            <div className="mt-2 flex items-end gap-2">
              <span className="font-display text-3xl font-bold text-white">
                {movie.vote_average.toFixed(1)}
              </span>
              <span className="mb-1 text-[10px] text-zinc-600">out of 10</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300"
                style={{ width: `${movie.vote_average * 10}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <section className="mt-10">
        <SectionHeader
          kicker="Similar DNA"
          title="Movies You Might Also Like"
          subtitle={
            similarQuery.data?.items.length
              ? `Content similarity across genre, story and craft — anchored to ${movie.title}.`
              : "Similar films surface here based on genre, keywords, cast and story."
          }
          actionLabel="Explore more"
          actionTo="/discover"
        />
        {similarQuery.isLoading ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className="aspect-[2/3] animate-pulse rounded-xl bg-white/[0.05]" />
            ))}
          </div>
        ) : similarQuery.data?.items.length ? (
          <MediaRow>
            {similarQuery.data.items.map((item) => (
              <MovieCard
                key={item.movie.id}
                movie={item.movie}
                matchScore={item.match_score}
                reason={item.reason}
              />
            ))}
          </MediaRow>
        ) : (
          <p className="rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-zinc-500">
            You have explored every close relative of this film. Try another title in the
            catalogue.
          </p>
        )}
      </section>
    </div>
  );
}
