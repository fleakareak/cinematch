import { useEffect, useState } from "react";
import type { Movie } from "../lib/types";
import { genreGradient, posterPalette } from "../lib/utils";

export function Poster({
  movie,
  className = "",
  priority = false,
}: {
  movie: Pick<Movie, "id" | "title" | "poster_url" | "release_year" | "genres">;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [movie.poster_url]);

  if (movie.poster_url && !failed) {
    return (
      <img
        src={movie.poster_url}
        alt={`${movie.title} poster`}
        loading={priority ? "eager" : "lazy"}
        onError={() => setFailed(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const [start, end, accent] = posterPalette(movie.id);
  const initial = movie.title.replace(/^(the|a|an)\s+/i, "").charAt(0);
  return (
    <div
      className={`relative flex h-full w-full flex-col overflow-hidden bg-gradient-to-br ${genreGradient(movie.genres)} ${className}`}
      style={{
        background: `radial-gradient(circle at 78% 20%, ${accent}45, transparent 45%), linear-gradient(145deg, ${start}, ${end} 75%)`,
      }}
      aria-label={`${movie.title} poster artwork`}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "repeating-linear-gradient(115deg, transparent 0, transparent 18px, rgba(255,255,255,.05) 18px, rgba(255,255,255,.05) 19px), radial-gradient(circle at 30% 75%, rgba(255,255,255,.12), transparent 35%)",
        }}
      />
      <div className="absolute -right-8 top-12 select-none font-display text-[11rem] font-black leading-none text-white/[0.055]">
        {initial}
      </div>
      <div className="relative flex flex-1 flex-col p-4">
        <span className="text-[8px] font-bold uppercase tracking-[0.34em] text-white/45">
          A CineMatch Selection
        </span>
        <div className="mt-auto">
          <div className="mb-2 h-px w-10" style={{ backgroundColor: accent }} />
          <h3 className="font-display text-xl font-bold leading-[0.95] tracking-tight text-white/95">
            {movie.title}
          </h3>
          <p className="mt-2 text-[9px] uppercase tracking-[0.24em] text-white/45">
            {movie.release_year} · {movie.genres.slice(0, 2).join(" / ")}
          </p>
        </div>
      </div>
    </div>
  );
}
