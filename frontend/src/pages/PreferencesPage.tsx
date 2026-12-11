import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  BrainCircuit,
  Check,
  ChevronRight,
  Compass,
  Film,
  Layers3,
  Loader2,
  Pencil,
  Save,
  Sparkles,
  Star,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../lib/AuthContext";
import { useToast } from "../lib/ToastContext";
import { useLibraryActions } from "../hooks/useLibraryActions";
import { ErrorState, PageLoader } from "../components/States";
import { Avatar } from "../components/Avatar";
import { Poster } from "../components/Poster";
import { StarRating } from "../components/StarRating";
import { cn } from "../lib/utils";

const SIGNALS = [
  {
    icon: Layers3,
    title: "Content DNA",
    description:
      "Your liked films become a TF-IDF profile across genres, keywords, director, cast and story. Cosine similarity finds the closest matches.",
    color: "text-sky-400 bg-sky-400/10",
  },
  {
    icon: Users,
    title: "Viewer chemistry",
    description:
      "Mean-centred user rating vectors identify viewers with taste like yours. Their unseen favourites feed your collaborative signal.",
    color: "text-ember-400 bg-ember-400/10",
  },
  {
    icon: BrainCircuit,
    title: "Hybrid ranking",
    description:
      "Both signals blend with audience quality and popularity. The collaborative weight rises as you leave more ratings.",
    color: "text-emerald-400 bg-emerald-400/10",
  },
];

export function PreferencesPage() {
  const { user, refreshUser } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { rateMovie, removeRating, isPending } = useLibraryActions();
  const [selectedGenres, setSelectedGenres] = useState<number[]>(
    () => user?.favorite_genres.map((genre) => genre.id) ?? [],
  );
  const [savedGenres, setSavedGenres] = useState<number[]>(
    () => user?.favorite_genres.map((genre) => genre.id) ?? [],
  );
  const [saving, setSaving] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [welcome, setWelcome] = useState(
    () => new URLSearchParams(window.location.search).get("welcome") === "1",
  );

  const genresQuery = useQuery({
    queryKey: ["genres"],
    queryFn: api.movies.genres,
    staleTime: Infinity,
  });
  const ratingsQuery = useQuery({
    queryKey: ["ratings"],
    queryFn: api.ratings.list,
  });

  const dirty = useMemo(() => {
    const left = [...selectedGenres].sort().join(",");
    const right = [...savedGenres].sort().join(",");
    return left !== right;
  }, [selectedGenres, savedGenres]);

  if (!user) return <PageLoader />;

  const toggleGenre = (id: number) => {
    setSelectedGenres((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const savePreferences = async () => {
    setSaving(true);
    try {
      await api.preferences.update(selectedGenres);
      setSavedGenres([...selectedGenres]);
      await refreshUser();
      await queryClient.invalidateQueries();
      toast.success(
        selectedGenres.length
          ? "Taste profile updated. Recommendations have been refreshed."
          : "Favorite genres cleared. Recommendations will use your ratings.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  };

  const saveName = async () => {
    if (name.trim().length < 2) {
      toast.error("Name must be at least 2 characters.");
      return;
    }
    try {
      await api.profile.update(name.trim());
      await refreshUser();
      setEditingName(false);
      toast.success("Profile name updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update profile.");
    }
  };

  const rated = ratingsQuery.data ?? [];
  const averageRating = rated.length
    ? (rated.reduce((sum, item) => sum + item.rating, 0) / rated.length).toFixed(1)
    : null;

  return (
    <div className="animate-fade-in">
      <div className="mb-7">
        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.28em] text-ember-400">
          Personalization studio
        </p>
        <h1 className="font-display text-[32px] font-bold tracking-[-0.04em] text-white sm:text-[38px]">
          Your taste, decoded
        </h1>
        <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-zinc-500">
          The more the engine knows, the sharper your recommendations become. Set your
          genres and rate films to shape both sides of the hybrid model.
        </p>
      </div>

      {welcome && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-ember-500/20 bg-gradient-to-r from-ember-500/[0.12] to-transparent p-4">
          <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-ember-400" />
          <div className="flex-1">
            <p className="text-sm font-semibold text-white">Welcome to CineMatch, {user.name.split(" ")[0]}.</p>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
              Start by choosing a few favorite genres below. Then explore and rate at least
              three films to switch on collaborative filtering.
            </p>
          </div>
          <button
            onClick={() => setWelcome(false)}
            className="text-zinc-500 hover:text-white"
            aria-label="Dismiss welcome message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          {/* Profile banner */}
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.045] to-white/[0.015] p-5 sm:p-6">
            <div
              className="absolute -right-10 -top-16 h-48 w-48 rounded-full opacity-20 blur-3xl"
              style={{ background: user.avatar_color }}
            />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
              <Avatar name={user.name} color={user.avatar_color} size="lg" />
              <div className="flex-1">
                {editingName ? (
                  <div className="flex items-center gap-2">
                    <input
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      className="h-9 w-full max-w-xs rounded-lg border border-white/10 bg-black/25 px-3 text-sm font-semibold text-white outline-none focus:border-ember-500/40"
                      autoFocus
                    />
                    <button
                      onClick={saveName}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-ember-500 text-black"
                      aria-label="Save name"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => {
                        setName(user.name);
                        setEditingName(false);
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/5 text-zinc-400"
                      aria-label="Cancel name edit"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-white">{user.name}</h2>
                    <button
                      onClick={() => setEditingName(true)}
                      className="rounded p-1 text-zinc-600 transition hover:text-zinc-300"
                      aria-label="Edit name"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Member since {new Date(user.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })} · {user.email}
                </p>
                <div className="mt-3 flex flex-wrap gap-4">
                  <div>
                    <p className="font-display text-lg font-bold text-white">{rated.length}</p>
                    <p className="text-[8px] uppercase tracking-wider text-zinc-600">Ratings</p>
                  </div>
                  <div className="h-8 w-px bg-white/[0.07]" />
                  <div>
                    <p className="font-display text-lg font-bold text-white">{user.stats.watched_count}</p>
                    <p className="text-[8px] uppercase tracking-wider text-zinc-600">Watched</p>
                  </div>
                  <div className="h-8 w-px bg-white/[0.07]" />
                  <div>
                    <p className="font-display text-lg font-bold text-white">
                      {averageRating ?? "—"}
                    </p>
                    <p className="text-[8px] uppercase tracking-wider text-zinc-600">Avg. rating</p>
                  </div>
                  <div className="h-8 w-px bg-white/[0.07]" />
                  <div>
                    <p className="font-display text-lg font-bold text-white">
                      {savedGenres.length}
                    </p>
                    <p className="text-[8px] uppercase tracking-wider text-zinc-600">Genres</p>
                  </div>
                </div>
              </div>
              <Link
                to="/discover"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.035] px-3 py-2 text-[10px] font-medium text-zinc-400 transition hover:border-white/20 hover:text-white"
              >
                <Compass className="h-3.5 w-3.5" /> Find films to rate
              </Link>
            </div>
          </div>

          {/* Genres */}
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Layers3 className="h-4 w-4 text-ember-400" />
                  <h2 className="font-display text-base font-semibold text-white">
                    Favorite genres
                  </h2>
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Pick everything you love. These act as a content-model prior before you
                  rate a single film.
                </p>
              </div>
              {dirty && (
                <span className="flex shrink-0 items-center gap-1 rounded-full bg-amber-400/10 px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-amber-300">
                  <span className="h-1 w-1 rounded-full bg-amber-400" /> Unsaved
                </span>
              )}
            </div>

            {genresQuery.isLoading ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Array.from({ length: 16 }).map((_, index) => (
                  <div key={index} className="h-16 animate-pulse rounded-xl bg-white/[0.04]" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                {(genresQuery.data ?? []).map((genre) => {
                  const active = selectedGenres.includes(genre.id);
                  return (
                    <button
                      key={genre.id}
                      onClick={() => toggleGenre(genre.id)}
                      className={cn(
                        "group relative flex items-center gap-2.5 overflow-hidden rounded-xl border px-3 py-3 text-left transition",
                        active
                          ? "border-white/15 bg-white/[0.075]"
                          : "border-white/[0.055] bg-white/[0.015] hover:border-white/10 hover:bg-white/[0.035]",
                      )}
                    >
                      <span
                        className="h-6 w-1 shrink-0 rounded-full transition group-hover:h-7"
                        style={{ backgroundColor: active ? genre.accent : "#3f3f46" }}
                      />
                      <span className={cn("text-[11px] font-medium", active ? "text-white" : "text-zinc-500")}>
                        {genre.name}
                      </span>
                      {active && (
                        <span className="ml-auto flex h-4 w-4 items-center justify-center rounded-full bg-white text-black">
                          <Check className="h-2.5 w-2.5" strokeWidth={3} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-5 flex items-center justify-between border-t border-white/[0.06] pt-4">
              <p className="text-[10px] text-zinc-600">
                {selectedGenres.length} selected
                {dirty ? " · changes not saved yet" : " · up to date"}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setSelectedGenres([...savedGenres])}
                  disabled={!dirty || saving}
                  className="btn-secondary !h-9 !px-3 !text-[10px]"
                >
                  Reset
                </button>
                <button
                  onClick={savePreferences}
                  disabled={!dirty || saving}
                  className="btn-primary !h-9 !px-4 !text-[10px]"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                  {saving ? "Saving..." : "Save taste"}
                </button>
              </div>
            </div>
          </div>

          {/* Ratings */}
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-400" />
                  <h2 className="font-display text-base font-semibold text-white">
                    Your movie ratings
                  </h2>
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Every star changes the profile. Ratings of 4–5 build the positive content
                  vector, 1–2 suppress similar titles.
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-white/[0.06] bg-white/[0.025] px-2.5 py-1 text-[9px] text-zinc-500">
                {rated.length} rated
              </span>
            </div>

            {ratingsQuery.isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="h-24 animate-pulse rounded-xl bg-white/[0.035]" />
                ))}
              </div>
            ) : ratingsQuery.isError ? (
              <ErrorState message="Could not load your ratings." onRetry={() => ratingsQuery.refetch()} />
            ) : rated.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/10 p-8 text-center">
                <Star className="h-7 w-7 text-zinc-700" />
                <p className="mt-3 text-sm font-medium text-zinc-300">No ratings yet</p>
                <p className="mt-1 max-w-sm text-[11px] leading-relaxed text-zinc-600">
                  Open any film and leave a star rating. Three or more ratings activates the
                  collaborative filtering layer.
                </p>
                <Link to="/discover" className="btn-secondary mt-4">
                  <Compass className="h-4 w-4" /> Explore films
                </Link>
              </div>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {rated.map((item) => (
                  <div
                    key={item.movie.id}
                    className="flex gap-3 rounded-xl border border-white/[0.055] bg-black/15 p-2.5 transition hover:border-white/10"
                  >
                    <Link
                      to={`/movie/${item.movie.id}`}
                      className="h-[104px] w-[70px] shrink-0 overflow-hidden rounded-lg"
                    >
                      <Poster movie={item.movie} />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/movie/${item.movie.id}`}
                          className="line-clamp-1 text-[12px] font-semibold text-zinc-200 transition hover:text-ember-300"
                        >
                          {item.movie.title}
                        </Link>
                        <button
                          onClick={() => removeRating(item.movie.id)}
                          disabled={isPending(`rate-${item.movie.id}`)}
                          className="rounded p-1 text-zinc-700 transition hover:bg-white/5 hover:text-red-400 disabled:opacity-40"
                          aria-label={`Remove rating for ${item.movie.title}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <p className="text-[9px] text-zinc-600">
                        {item.movie.release_year} · {item.movie.genres.slice(0, 2).join(" · ")}
                      </p>
                      <div className="mt-auto pt-2">
                        <StarRating
                          value={item.rating}
                          size="sm"
                          disabled={isPending(`rate-${item.movie.id}`)}
                          onChange={(rating) => rateMovie(item.movie.id, rating)}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Algorithm / taste signals sidebar */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-white/[0.07] bg-gradient-to-br from-ember-500/[0.08] via-white/[0.02] to-transparent p-5">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-emerald-300">
                Live learning
              </p>
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold text-white">
              How your picks are made
            </h3>
            <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">
              CineMatch never hardcodes recommendations. Each signal is computed from your
              current profile and the movie catalogue.
            </p>
            <div className="mt-4 space-y-3">
              {SIGNALS.map((signal) => (
                <div key={signal.title} className="flex gap-3">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${signal.color}`}>
                    <signal.icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold text-zinc-300">{signal.title}</p>
                    <p className="mt-0.5 text-[10px] leading-relaxed text-zinc-600">
                      {signal.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-zinc-500">
                Current taste map
              </h3>
              <Sparkles className="h-3.5 w-3.5 text-ember-400" />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {savedGenres.length ? (
                savedGenres.map((genreId) => {
                  const genre = genresQuery.data?.find((item) => item.id === genreId);
                  if (!genre) return null;
                  return (
                    <span
                      key={genreId}
                      className="rounded-md border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-[9px] text-zinc-400"
                    >
                      {genre.name}
                    </span>
                  );
                })
              ) : (
                <p className="text-[10px] text-zinc-600">No genres saved yet.</p>
              )}
            </div>
            <div className="mt-4 space-y-2 border-t border-white/[0.06] pt-3.5">
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-zinc-600">Content profile</span>
                <span className="font-semibold text-sky-300">
                  {rated.length + savedGenres.length > 0 ? "Active" : "Waiting"}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px]">
                <span className="text-zinc-600">Collaborative layer</span>
                <span className={cn("font-semibold", rated.length >= 3 ? "text-emerald-300" : "text-amber-300")}>
                  {rated.length >= 3 ? "Active" : `${Math.max(0, 3 - rated.length)} ratings to go`}
                </span>
              </div>
            </div>
            <Link
              to="/"
              className="mt-4 flex items-center justify-between rounded-lg bg-white/[0.04] px-3 py-2.5 text-[10px] font-semibold text-zinc-300 transition hover:bg-white/[0.07] hover:text-white"
            >
              See refreshed picks
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-zinc-600">
              <Film className="h-3 w-3 text-ember-400" /> Sample catalogue
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-zinc-600">
              75 films · 16 genres · 15 synthetic taste profiles powering the collaborative
              neighbourhood. Your account starts with a clean slate.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
