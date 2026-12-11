import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Bookmark,
  BrainCircuit,
  Compass,
  Home,
  LogOut,
  Search,
  Settings2,
  UserRound,
} from "lucide-react";
import { useAuth } from "../lib/AuthContext";
import { Avatar } from "./Avatar";
import { Logo } from "./Logo";
import { cn } from "../lib/utils";

const NAV = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/discover", label: "Explore", icon: Compass },
  { to: "/my-list", label: "My List", icon: Bookmark },
  { to: "/preferences", label: "Taste Profile", icon: Settings2 },
];

function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] flex-col border-r border-white/[0.055] bg-ink-950/85 px-5 pb-5 pt-7 backdrop-blur-xl lg:flex">
      <div className="px-1">
        <Logo />
      </div>
      <p className="mb-2 mt-9 px-3 text-[9px] font-bold uppercase tracking-[0.28em] text-zinc-600">
        Discover
      </p>
      <nav className="space-y-1">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition",
                isActive
                  ? "bg-gradient-to-r from-ember-500/15 to-transparent text-white"
                  : "text-zinc-500 hover:bg-white/[0.035] hover:text-zinc-200",
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className={cn(
                    "h-[17px] w-[17px] transition",
                    isActive ? "text-ember-400" : "text-zinc-600 group-hover:text-zinc-400",
                  )}
                />
                {item.label}
                {isActive && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-ember-400" />}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto space-y-4">
        <div className="relative overflow-hidden rounded-2xl border border-ember-500/15 bg-gradient-to-br from-ember-500/[0.12] via-white/[0.025] to-transparent p-4">
          <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full bg-ember-500/15 blur-2xl" />
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-emerald-300">
              Engine online
            </span>
          </div>
          <div className="mt-3 flex items-start gap-2.5">
            <BrainCircuit className="mt-0.5 h-4 w-4 shrink-0 text-ember-400" />
            <p className="text-[10.5px] leading-relaxed text-zinc-500">
              Hybrid TF-IDF + collaborative filtering is learning from every rating.
            </p>
          </div>
          <Link
            to="/preferences"
            className="mt-3 inline-flex items-center gap-1 text-[10px] font-semibold text-ember-300 transition hover:text-ember-200"
          >
            Tune your taste
            <span aria-hidden>→</span>
          </Link>
        </div>
        <p className="px-2 text-[9px] uppercase tracking-[0.16em] text-zinc-700">
          CineMatch · ML recommender
        </p>
      </div>
    </aside>
  );
}

function ProfileMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!user) return null;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] py-1 pl-1 pr-2 transition hover:border-white/15 hover:bg-white/[0.06]"
        aria-expanded={open}
        aria-label="Open profile menu"
      >
        <Avatar name={user.name} color={user.avatar_color} size="sm" />
        <span className="hidden max-w-[110px] truncate text-xs font-semibold text-zinc-300 sm:block">
          {user.name.split(" ")[0]}
        </span>
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 animate-fade-in overflow-hidden rounded-2xl border border-white/10 bg-ink-800/95 p-2 shadow-card backdrop-blur-xl">
          <div className="flex items-center gap-3 rounded-xl bg-white/[0.035] p-3">
            <Avatar name={user.name} color={user.avatar_color} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-white">{user.name}</p>
              <p className="truncate text-[10px] text-zinc-500">{user.email}</p>
            </div>
          </div>
          <Link
            to="/preferences"
            onClick={() => setOpen(false)}
            className="mt-1.5 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <UserRound className="h-4 w-4" /> Taste profile
          </Link>
          <Link
            to="/my-list"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <Bookmark className="h-4 w-4" /> Watch history
          </Link>
          <button
            onClick={() => {
              setOpen(false);
              logout();
              navigate("/login");
            }}
            className="mt-1 flex w-full items-center gap-2.5 rounded-lg border-t border-white/[0.06] px-3 py-2.5 text-xs text-red-400/80 transition hover:bg-red-500/[0.07] hover:text-red-300"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Topbar() {
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.pathname === "/discover") {
      setSearch(new URLSearchParams(location.search).get("search") ?? "");
    }
  }, [location.pathname, location.search]);

  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement)?.tagName;
      if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(tag)) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", focusSearch);
    return () => document.removeEventListener("keydown", focusSearch);
  }, []);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const term = search.trim();
    navigate(term ? `/discover?search=${encodeURIComponent(term)}` : "/discover");
  };

  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.05] bg-ink-950/70 backdrop-blur-2xl">
      <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-9">
        <div className="lg:hidden">
          <Logo compact to="/" />
        </div>
        <form onSubmit={submit} className="relative max-w-lg flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-600" />
          <input
            ref={inputRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search films, directors, moods..."
            className="h-10 w-full rounded-full border border-white/[0.07] bg-white/[0.035] pl-10 pr-14 text-xs text-zinc-200 outline-none transition placeholder:text-zinc-600 focus:border-ember-500/30 focus:bg-white/[0.05] focus:ring-4 focus:ring-ember-500/[0.06]"
            aria-label="Search movies"
          />
          <kbd className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 rounded border border-white/10 px-1.5 py-0.5 text-[9px] font-medium text-zinc-600 sm:block">
            /
          </kbd>
        </form>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-emerald-400/10 bg-emerald-400/[0.05] px-3 py-1.5 md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-300/80">
              ML live
            </span>
          </div>
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}

function MobileNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.07] bg-ink-950/92 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-2xl lg:hidden">
      <div className="mx-auto flex max-w-md items-center justify-around">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "relative flex min-w-[60px] flex-col items-center gap-1 rounded-lg px-2 py-1.5 text-[9px] font-medium transition",
                isActive ? "text-ember-400" : "text-zinc-600",
              )
            }
          >
            {({ isActive }) => (
              <>
                {isActive && (
                  <span className="absolute -top-2 h-0.5 w-6 rounded-full bg-ember-400" />
                )}
                <item.icon className="h-[18px] w-[18px]" />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen lg:pl-[236px]">
      <Sidebar />
      <Topbar />
      <main className="mx-auto w-full max-w-[1560px] px-4 pb-28 pt-6 sm:px-6 lg:px-9 lg:pb-12 lg:pt-7">
        {children}
      </main>
      <MobileNav />
    </div>
  );
}
