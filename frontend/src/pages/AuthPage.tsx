import { useState, type FormEvent } from "react";
import { Navigate, useLocation } from "react-router-dom";
import {
  ArrowRight,
  AtSign,
  BrainCircuit,
  Eye,
  EyeOff,
  Lock,
  Play,
  Sparkles,
  Star,
  UserRound,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { Logo } from "../components/Logo";

const SHOWCASE = [
  { src: "/static/posters/inception.jpg", title: "Inception", rating: "8.8" },
  { src: "/static/posters/dune.jpg", title: "Dune", rating: "8.0" },
  { src: "/static/posters/parasite.png", title: "Parasite", rating: "8.5" },
  { src: "/static/posters/interstellar.jpg", title: "Interstellar", rating: "8.7" },
  { src: "/static/posters/the-dark-knight.jpg", title: "The Dark Knight", rating: "9.0" },
  { src: "/static/posters/spirited-away.png", title: "Spirited Away", rating: "8.6" },
];

export function AuthPage() {
  const { user, login, register, demoLogin } = useAuth();
  const location = useLocation();
  const requestedPath = (location.state as { from?: string } | null)?.from;
  const redirectTo =
    requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
      ? requestedPath
      : "/";
  // The redirect guard below fires as soon as the session is adopted. Keeping
  // the destination in state avoids racing an imperative navigate() call.
  const [destination, setDestination] = useState(redirectTo);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  if (user) return <Navigate to={destination} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "register") {
        if (name.trim().length < 2) throw new Error("Please tell us your name.");
        if (password.length < 8) throw new Error("Password must be at least 8 characters.");
        if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
          throw new Error("Password must include at least one letter and one number.");
        setDestination("/preferences?welcome=1");
        await register(name.trim(), email.trim(), password);
      } else {
        setDestination(redirectTo);
        await login(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const tryDemo = async () => {
    setError("");
    setDemoLoading(true);
    try {
      setDestination(redirectTo);
      await demoLogin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open the demo.");
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-ink-950">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(249,115,22,.12),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(14,165,233,.07),_transparent_45%)]" />
      <div className="relative grid min-h-screen lg:grid-cols-[1.08fr_0.92fr]">
        {/* Cinematic marketing panel */}
        <div className="relative hidden overflow-hidden border-r border-white/[0.06] p-10 lg:flex lg:flex-col xl:p-14">
          <div className="relative z-20">
            <Logo />
          </div>

          <div className="relative z-10 my-auto max-w-xl py-12">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-ember-400/20 bg-ember-500/[0.07] px-3 py-1.5">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute h-full w-full animate-ping rounded-full bg-ember-400 opacity-70" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-ember-400" />
              </span>
              <span className="text-[9px] font-bold uppercase tracking-[0.22em] text-ember-300">
                Taste intelligence, not guesswork
              </span>
            </div>
            <h1 className="font-display text-[54px] font-extrabold leading-[0.93] tracking-[-0.045em] text-white xl:text-[66px]">
              Find the film you
              <span className="block bg-gradient-to-r from-ember-300 via-orange-400 to-amber-200 bg-clip-text text-transparent">
                didn't know you needed.
              </span>
            </h1>
            <p className="mt-6 max-w-md text-sm leading-relaxed text-zinc-500">
              CineMatch blends the DNA of every film with what viewers like you
              love — then keeps learning with every star you leave behind.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              {[
                { icon: BrainCircuit, label: "TF-IDF + cosine similarity" },
                { icon: Sparkles, label: "Collaborative filtering" },
                { icon: Star, label: "Personalized star matching" },
              ].map((item) => (
                <span
                  key={item.label}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[10px] font-medium text-zinc-400"
                >
                  <item.icon className="h-3.5 w-3.5 text-ember-400" />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="relative z-10 mt-4">
            <div className="poster-marquee flex items-end gap-3.5">
              {SHOWCASE.map((poster, index) => (
                <div
                  key={poster.title}
                  className="group relative w-[112px] shrink-0 overflow-hidden rounded-lg border border-white/10 bg-ink-800 shadow-card xl:w-[126px]"
                  style={{
                    transform: `rotate(${index % 2 === 0 ? -1.5 : 1.5}deg) translateY(${index % 3 === 0 ? -10 : 0}px)`,
                  }}
                >
                  <div className="aspect-[2/3]">
                    <img
                      src={poster.src}
                      alt={`${poster.title} poster`}
                      className="h-full w-full object-cover opacity-75 transition duration-500 group-hover:opacity-100"
                      loading="lazy"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black to-transparent px-2 pb-2 pt-8">
                    <p className="truncate text-[9px] font-semibold text-white">{poster.title}</p>
                    <p className="flex items-center gap-0.5 text-[8px] text-amber-400">
                      <Star className="h-2 w-2 fill-current" /> {poster.rating}
                    </p>
                  </div>
                  {index === 2 && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-ember-500 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wide text-black">
                      97% match
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="mt-5 flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-zinc-700">
              <Play className="h-3 w-3" /> 75 films · 16 genres · one taste engine
            </p>
          </div>
        </div>

        {/* Auth form */}
        <div className="relative flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:justify-center lg:px-14 xl:px-20">
          <div className="mb-12 flex items-center justify-between lg:hidden">
            <Logo />
            <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.06] px-2.5 py-1 text-[8px] font-bold uppercase tracking-widest text-emerald-300">
              ML live
            </span>
          </div>

          <div className="mx-auto w-full max-w-[420px]">
            <div className="mb-8">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.3em] text-ember-400">
                {mode === "login" ? "Welcome back" : "Join the club"}
              </p>
              <h2 className="font-display text-4xl font-bold tracking-[-0.035em] text-white">
                {mode === "login" ? "Your seat is waiting." : "Build your perfect watchlist."}
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-zinc-500">
                {mode === "login"
                  ? "Sign in to pick up your personalized recommendations where you left off."
                  : "Tell us what you love. Our engine handles the rest."}
              </p>
            </div>

            <button
              onClick={tryDemo}
              disabled={demoLoading || loading}
              className="group flex w-full items-center justify-between rounded-xl border border-ember-500/25 bg-gradient-to-r from-ember-500/[0.14] to-ember-500/[0.035] px-4 py-3.5 text-left transition hover:border-ember-400/40 hover:from-ember-500/[0.2] disabled:opacity-60"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ember-500/15 text-ember-400">
                  <Sparkles className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-xs font-semibold text-white">
                    {demoLoading ? "Opening your screening room..." : "Explore the demo profile"}
                  </span>
                  <span className="block text-[10px] text-zinc-500">Pre-loaded tastes, ratings & history</span>
                </span>
              </span>
              <ArrowRight className="h-4 w-4 text-ember-400 transition group-hover:translate-x-0.5" />
            </button>

            <div className="my-7 flex items-center gap-3">
              <div className="h-px flex-1 bg-white/[0.07]" />
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-zinc-700">
                or use your account
              </span>
              <div className="h-px flex-1 bg-white/[0.07]" />
            </div>

            <form onSubmit={submit} className="space-y-3.5">
              {mode === "register" && (
                <label className="input-shell group">
                  <UserRound className="input-icon" />
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    placeholder="Your name"
                    autoComplete="name"
                    required
                    className="input-field"
                  />
                </label>
              )}
              <label className="input-shell group">
                <AtSign className="input-icon" />
                <input
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email address"
                  autoComplete="email"
                  required
                  className="input-field"
                />
              </label>
              <label className="input-shell group">
                <Lock className="input-icon" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "register" ? "Create a password (8+ characters)" : "Password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={8}
                  className="input-field pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 text-zinc-600 transition hover:text-zinc-300"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </label>

              {error && (
                <p className="rounded-lg border border-red-500/15 bg-red-500/[0.07] px-3 py-2.5 text-[11px] leading-relaxed text-red-300">
                  {error}
                </p>
              )}

              <button type="submit" disabled={loading} className="btn-primary !mt-5 w-full justify-center !py-3">
                {loading
                  ? "One moment..."
                  : mode === "login"
                    ? "Sign in to CineMatch"
                    : "Create my account"}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </button>
            </form>

            <p className="mt-6 text-center text-[11px] text-zinc-600">
              {mode === "login" ? "New to CineMatch?" : "Already have an account?"}{" "}
              <button
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setError("");
                }}
                className="font-semibold text-zinc-300 transition hover:text-ember-300"
              >
                {mode === "login" ? "Create an account" : "Sign in"}
              </button>
            </p>

            <div className="mt-10 rounded-xl border border-white/[0.05] bg-white/[0.02] p-3.5">
              <p className="text-[9px] uppercase tracking-[0.18em] text-zinc-600">Demo credentials</p>
              <p className="mt-1.5 font-mono text-[10px] text-zinc-500">
                demo@cinematch.app <span className="mx-1 text-zinc-700">/</span> demo1234
              </p>
            </div>
          </div>

          <p className="mt-8 text-center text-[9px] uppercase tracking-[0.15em] text-zinc-700 lg:mt-14">
            Built with React, FastAPI & scikit-learn
          </p>
        </div>
      </div>
    </div>
  );
}
