import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  BrainCircuit,
  Check,
  Clock3,
  Compass,
  Flame,
  Layers3,
  Sparkles,
  Star,
  Trophy,
} from "lucide-react";
import { api } from "../lib/api";
import type { DashboardData, Recommendation, WatchHistoryItem } from "../lib/types";
import { useAuth } from "../lib/AuthContext";
import { greeting, relativeDate } from "../lib/utils";
import { EmptyState, ErrorState, RowSkeleton } from "../components/States";
import { Hero } from "../components/Hero";
import { MediaRow } from "../components/MediaRow";
import { MovieCard } from "../components/MovieCard";
import { Poster } from "../components/Poster";
import { SectionHeader } from "../components/SectionHeader";

const WEIGHT_LABELS: Record<string, string> = {
  content: "Content DNA",
  cf: "Viewer chemistry",
  quality: "Critic quality",
  popularity: "Buzz",
};

function Welcome({ data }: { data: DashboardData }) {
  const firstName = data.user.name.split(" ")[0];
  const stats = data.user.stats;
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <p className="mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.28em] text-ember-400">
          <span className="h-px w-5 bg-ember-500/60" />
          {greeting()}, {firstName}
        </p>
        <h1 className="font-display text-[27px] font-bold leading-tight tracking-[-0.035em] text-white sm:text-[34px]">
          Your next favorite film is close.
        </h1>
        <p className="mt-1.5 max-w-xl text-xs leading-relaxed text-zinc-500">
          {stats.rated_count > 0
            ? `The engine has learned from ${stats.rated_count} rating${stats.rated_count === 1 ? "" : "s"} and ${stats.watched_count} watch${stats.watched_count === 1 ? "" : "es"}.`
            : "Rate a few films and the engine will start mapping your taste."}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.065] bg-white/[0.025] px-3 py-2 text-[10px] text-zinc-500">
          <Star className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-bold text-zinc-200">{stats.rated_count}</span> rated
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl border border-white/[0.065] bg-white/[0.025] px-3 py-2 text-[10px] text-zinc-500">
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-bold text-zinc-200">{stats.watched_count}</span> watched
        </span>
        <Link
          to="/preferences"
          className="inline-flex items-center gap-2 rounded-xl border border-ember-500/20 bg-ember-500/[0.07] px-3 py-2 text-[10px] font-semibold text-ember-300 transition hover:bg-ember-500/[0.12]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Tune taste profile
        </Link>
      </div>
    </div>
  );
}

function BecauseRow({ data }: { data: DashboardData }) {
  const section = data.because_you_liked;
  if (!section.items.length) return null;
  return (
    <section className="mt-10">
      <SectionHeader
        kicker={section.headline}
        title="Movies You Might Also Like"
        subtitle="Films the content model places closest to a story already in your taste profile."
        actionLabel="Explore more"
        actionTo="/discover"
      />
      <MediaRow>
        {section.items.map((item) => (
          <MovieCard
            key={item.movie.id}
            movie={item.movie}
            matchScore={item.match_score}
            reason={item.reason}
          />
        ))}
      </MediaRow>
    </section>
  );
}

function TasteEngineCard({ data }: { data: DashboardData }) {
  const weights = data.algorithm.weights;
  const hasWeights = Object.keys(weights).length > 0;
  const engineState = data.algorithm.cold_start
    ? "Cold start"
    : data.algorithm.based_on.cf_available
      ? "Trained"
      : "Content mode";
  const stateClass = data.algorithm.cold_start
    ? "border-amber-400/15 bg-amber-400/[0.05] text-amber-300"
    : data.algorithm.based_on.cf_available
      ? "border-emerald-400/15 bg-emerald-400/[0.05] text-emerald-300"
      : "border-sky-400/15 bg-sky-400/[0.05] text-sky-300";
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-5">
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-ember-500/[0.09] blur-3xl" />
      <div className="relative">
        <div className="flex items-center justify-between">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-ember-500/10 text-ember-400">
            <BrainCircuit className="h-4.5 w-4.5" />
          </span>
          <span className={`rounded-full border px-2 py-1 text-[8px] font-bold uppercase tracking-widest ${stateClass}`}>
            {engineState}
          </span>
        </div>
        <h3 className="mt-4 font-display text-base font-semibold text-white">Inside your taste engine</h3>
        <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-500">
          {data.algorithm.summary}
        </p>

        <div className="mt-4 space-y-2.5">
          {hasWeights ? (
            Object.entries(weights)
              .filter(([, value]) => value > 0)
              .map(([key, value]) => (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-[9px]">
                    <span className="font-medium uppercase tracking-wider text-zinc-500">
                      {WEIGHT_LABELS[key] ?? key}
                    </span>
                    <span className="font-bold text-zinc-400">{Math.round(value * 100)}%</span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full bg-white/[0.055]">
                    <div
                      className={`h-full rounded-full ${
                        key === "content"
                          ? "bg-sky-400"
                          : key === "cf"
                            ? "bg-ember-400"
                            : key === "quality"
                              ? "bg-amber-300"
                              : "bg-fuchsia-400"
                      }`}
                      style={{ width: `${Math.max(3, value * 100)}%` }}
                    />
                  </div>
                </div>
              ))
          ) : (
            <p className="text-[10px] text-zinc-600">Start rating to reveal the signal mix.</p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-white/[0.06] pt-3.5">
          <div>
            <p className="text-[8px] uppercase tracking-wider text-zinc-600">Collaborative</p>
            <p className="mt-0.5 text-xs font-semibold text-zinc-300">
              {data.algorithm.based_on.cf_available ? "Active" : "Needs 3 ratings"}
            </p>
          </div>
          <div>
            <p className="text-[8px] uppercase tracking-wider text-zinc-600">Content model</p>
            <p className="mt-0.5 text-xs font-semibold text-zinc-300">TF-IDF · cosine</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function GenresCard({ data }: { data: DashboardData }) {
  return (
    <div className="flex flex-col rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers3 className="h-4 w-4 text-sky-400" />
          <h3 className="font-display text-sm font-semibold text-white">Favorite genres</h3>
        </div>
        <Link to="/preferences" className="text-[10px] font-semibold text-zinc-500 hover:text-white">
          Edit
        </Link>
      </div>
      {data.favorite_genres.length ? (
        <div className="flex flex-wrap gap-2">
          {data.favorite_genres.map((genre) => (
            <Link
              key={genre.id}
              to="/discover"
              className="group inline-flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.035] px-3 py-1.5 text-[10px] font-medium text-zinc-300 transition hover:border-white/15 hover:bg-white/[0.06]"
            >
              <span
                className="h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: genre.accent }}
              />
              {genre.name}
            </Link>
          ))}
        </div>
      ) : (
        <p className="text-[11px] leading-relaxed text-zinc-600">
          Pick a few genres to give the engine a head start.
        </p>
      )}
      <Link
        to="/preferences"
        className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-3 text-[10px] font-semibold text-ember-300/80 transition hover:text-ember-200"
      >
        Refine your signal
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}

function RecentlyWatchedCard({ item }: { item: WatchHistoryItem }) {
  return (
    <Link to={`/movie/${item.movie.id}`} className="group block">
      <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/[0.06] transition group-hover:ring-white/15">
        <Poster movie={item.movie} className="transition duration-500 group-hover:scale-105" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
        <span className="absolute bottom-2 left-2 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-[8px] font-medium text-zinc-300 backdrop-blur">
          <Clock3 className="h-2.5 w-2.5" /> {relativeDate(item.watched_at)}
        </span>
        {item.movie.user_rating && (
          <span className="absolute right-2 top-2 flex items-center gap-0.5 rounded-full bg-black/70 px-1.5 py-0.5 text-[9px] font-bold text-amber-300 backdrop-blur">
            <Star className="h-2.5 w-2.5 fill-current" /> {item.movie.user_rating}
          </span>
        )}
      </div>
      <p className="mt-2 line-clamp-1 text-[12px] font-semibold text-zinc-200 transition group-hover:text-ember-300">
        {item.movie.title}
      </p>
      <p className="text-[10px] text-zinc-600">{item.movie.release_year} · {item.movie.genres[0]}</p>
    </Link>
  );
}

function DashboardSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="mb-7 h-20 w-80 rounded-xl bg-white/[0.035]" />
      <div className="h-[430px] rounded-[22px] bg-white/[0.035]" />
      <div className="mt-10">
        <div className="mb-5 h-6 w-48 rounded bg-white/[0.05]" />
        <RowSkeleton />
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.recommendations.dashboard,
    staleTime: 30_000,
  });

  if (isLoading) return <DashboardSkeleton />;
  if (isError || !data) {
    return (
      <ErrorState
        message={error instanceof Error ? error.message : "Dashboard unavailable."}
        onRetry={() => refetch()}
      />
    );
  }

  const primary: Recommendation | null =
    data.recommendations[0] ??
    (data.trending[0]
      ? {
          movie: data.trending[0],
          match_score: 87,
          reason: "Trending with movie fans right now.",
          algorithm: "popular",
          content_score: 0,
          collaborative_score: 0,
          predicted_rating: null,
        }
      : null);

  const greetingName = (user ?? data.user).name.split(" ")[0];

  return (
    <div className="animate-fade-in">
      <Welcome data={data} />

      {primary ? (
        <Hero recommendation={primary} />
      ) : (
        <EmptyState
          title="Your screening room is empty"
          description="Add a few favorites and the engine will find your next watch."
          action={
            <Link to="/discover" className="btn-primary">
              <Compass className="h-4 w-4" /> Explore the catalogue
            </Link>
          }
        />
      )}

      {data.algorithm.cold_start && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-sky-400/10 bg-sky-400/[0.04] px-4 py-3">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
          <p className="text-[11px] leading-relaxed text-zinc-400">
            <span className="font-semibold text-sky-200">Cold start active.</span>{" "}
            These picks use audience quality and buzz. Rate at least three films to activate
            collaborative filtering and a sharper personal profile.
          </p>
          <Link to="/discover" className="ml-auto hidden shrink-0 text-[10px] font-semibold text-sky-300 sm:block">
            Start rating →
          </Link>
        </div>
      )}

      <section className="mt-10">
        <SectionHeader
          kicker="Curated by the engine"
          title={`Recommended for you, ${greetingName}`}
          subtitle="Ranked by the hybrid model — every explanation is generated from your taste signals."
          actionLabel="Explore more"
          actionTo="/discover"
        >
          <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.025] px-2.5 py-1 text-[9px] text-zinc-500 sm:inline-flex">
            <Sparkles className="h-3 w-3 text-ember-400" />
            {data.recommendations.length} matches
          </span>
        </SectionHeader>
        <MediaRow>
          {data.recommendations.map((item) => (
            <MovieCard
              key={item.movie.id}
              movie={item.movie}
              matchScore={item.match_score}
              reason={item.reason}
            />
          ))}
        </MediaRow>
      </section>

      <BecauseRow data={data} />

      <section className="mt-10">
        <SectionHeader
          kicker="Audience pulse"
          title="Trending this week"
          subtitle="What the CineMatch community is watching right now."
          actionLabel="Open explore"
          actionTo="/discover"
        >
          <Flame className="h-4 w-4 text-orange-400" />
        </SectionHeader>
        <MediaRow>
          {data.trending.map((movie) => (
            <MovieCard key={movie.id} movie={movie} />
          ))}
        </MediaRow>
      </section>

      <div className="mt-10 grid gap-6 xl:grid-cols-[1fr_340px]">
        <section className="min-w-0">
          <SectionHeader
            kicker="Hall of fame"
            title="Top rated on CineMatch"
            actionLabel="See all"
            actionTo="/discover?sort=rating"
          >
            <Trophy className="h-4 w-4 text-amber-400" />
          </SectionHeader>
          <MediaRow itemWidth="w-[148px] sm:w-[158px] lg:w-[170px]">
            {data.top_rated.map((movie, index) => (
              <MovieCard key={movie.id} movie={movie} rank={index + 1} />
            ))}
          </MediaRow>
        </section>

        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <TasteEngineCard data={data} />
          <GenresCard data={data} />
        </div>
      </div>

      <section className="mt-10">
        <SectionHeader
          kicker="Pick up where you left off"
          title="Recently watched"
          actionLabel="Full history"
          actionTo="/my-list"
        />
        {data.recently_watched.length ? (
          <MediaRow itemWidth="w-[210px] sm:w-[230px]">
            {data.recently_watched.map((item) => (
              <RecentlyWatchedCard key={item.movie.id} item={item} />
            ))}
          </MediaRow>
        ) : (
          <EmptyState
            title="Nothing in your history yet"
            description="Mark films as watched to keep your profile tidy and stop them appearing in recommendations."
            icon={<Clock3 className="h-6 w-6" />}
            action={
              <Link to="/discover" className="btn-secondary">
                Find something to watch <ArrowRight className="h-4 w-4" />
              </Link>
            }
          />
        )}
      </section>

      <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/[0.055] pt-6 sm:flex-row sm:items-center">
        <p className="text-[10px] leading-relaxed text-zinc-600">
          Recommendations are generated live from your ratings, watch history and genre
          preferences — no hardcoded picks.
        </p>
        <Link
          to="/preferences"
          className="flex shrink-0 items-center gap-1.5 text-[10px] font-semibold text-zinc-500 transition hover:text-ember-300"
        >
          Review taste profile <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </div>
  );
}
