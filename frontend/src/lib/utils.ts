/** Small class-name helper (keeps className composition readable). */
export function cn(...inputs: Array<string | false | null | undefined>) {
  return inputs.filter(Boolean).join(" ");
}

export function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

export function greeting(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export function formatRuntime(minutes: number) {
  if (!minutes) return "";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours}h ${remainder ? `${remainder}m` : ""}`.trim() : `${minutes}m`;
}

export function compactNumber(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return String(value);
}

export function relativeDate(iso: string) {
  const then = new Date(iso).getTime();
  const diffDays = Math.floor((Date.now() - then) / 86_400_000);
  if (diffDays <= 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 30) return `${Math.floor(diffDays / 7)}w ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function genreGradient(genres: string[]) {
  const map: Record<string, string> = {
    "Sci-Fi": "from-sky-500/40 via-indigo-900 to-black",
    Action: "from-orange-500/40 via-red-900 to-black",
    Drama: "from-rose-500/35 via-slate-900 to-black",
    Thriller: "from-amber-500/30 via-zinc-900 to-black",
    Horror: "from-red-700/40 via-neutral-950 to-black",
    Romance: "from-pink-500/35 via-rose-950 to-black",
    Comedy: "from-yellow-400/30 via-amber-950 to-black",
    Animation: "from-fuchsia-500/35 via-purple-950 to-black",
    Crime: "from-purple-600/35 via-zinc-950 to-black",
    Fantasy: "from-violet-500/35 via-indigo-950 to-black",
    Adventure: "from-amber-500/30 via-orange-950 to-black",
    Mystery: "from-indigo-500/35 via-slate-950 to-black",
    War: "from-stone-500/30 via-zinc-950 to-black",
    Western: "from-amber-700/35 via-stone-950 to-black",
    Music: "from-cyan-500/35 via-teal-950 to-black",
    Family: "from-green-500/30 via-emerald-950 to-black",
  };
  return map[genres[0]] ?? "from-zinc-600/30 via-zinc-900 to-black";
}

export function posterPalette(id: number) {
  const palettes = [
    ["#19233b", "#0a0c12", "#f97316"],
    ["#2b1420", "#09070a", "#fb7185"],
    ["#102b2c", "#080d0d", "#2dd4bf"],
    ["#2c1a0d", "#0b0907", "#f59e0b"],
    ["#21142e", "#09070c", "#a855f7"],
    ["#122033", "#07090c", "#38bdf8"],
    ["#2a2711", "#090907", "#eab308"],
    ["#2a1111", "#0b0707", "#ef4444"],
  ];
  return palettes[id % palettes.length];
}
