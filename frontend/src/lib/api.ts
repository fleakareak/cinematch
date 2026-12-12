import type {
  AuthResponse,
  DashboardData,
  Genre,
  Movie,
  MovieFilters,
  MovieListResponse,
  RatedMovie,
  RecommendationResponse,
  UserProfile,
  WatchHistoryItem,
} from "./types";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? "/api";
const TOKEN_KEY = "cinematch_token";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (options.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError(
      "Cannot reach the CineMatch server. Make sure the backend is running.",
      0,
    );
  }

  if (response.status === 401 && token) {
    window.dispatchEvent(new CustomEvent("cinematch:unauthorized"));
  }

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (typeof data?.detail === "string") message = data.detail;
      else if (Array.isArray(data?.detail)) message = data.detail[0]?.msg ?? message;
    } catch {
      // non-JSON error
    }
    throw new ApiError(message, response.status);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function query(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "" || value === false) return;
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, String(item)));
    } else {
      search.set(key, String(value));
    }
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const api = {
  auth: {
    login: (email: string, password: string) =>
      request<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }),
    register: (name: string, email: string, password: string) =>
      request<AuthResponse>("/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, password }),
      }),
    demo: () => request<AuthResponse>("/auth/demo", { method: "POST" }),
    me: () => request<UserProfile>("/auth/me"),
    logout: () =>
      request<{ message: string }>("/auth/logout", { method: "POST" }),
  },
  movies: {
    list: (filters: MovieFilters = {}) =>
      request<MovieListResponse>(`/movies${query(filters as Record<string, unknown>)}`),
    get: (id: number) => request<Movie>(`/movies/${id}`),
    genres: () => request<Genre[]>("/movies/genres"),
    similar: (id: number, limit = 8) =>
      request<{ seed: Movie; items: RecommendationResponse["items"] }>(
        `/movies/${id}/similar?limit=${limit}`,
      ),
    trending: (limit = 12) => request<Movie[]>(`/movies/trending?limit=${limit}`),
    topRated: (limit = 12) => request<Movie[]>(`/movies/top-rated?limit=${limit}`),
  },
  recommendations: {
    get: (limit = 12) =>
      request<RecommendationResponse>(`/recommendations?limit=${limit}`),
    dashboard: () => request<DashboardData>("/dashboard"),
  },
  preferences: {
    update: (genreIds: number[]) =>
      request<UserProfile>("/users/preferences", {
        method: "PUT",
        body: JSON.stringify({ genre_ids: genreIds }),
      }),
  },
  ratings: {
    rate: (movieId: number, rating: number) =>
      request<RatedMovie>(`/movies/${movieId}/rate`, {
        method: "POST",
        body: JSON.stringify({ rating }),
      }),
    remove: (movieId: number) =>
      request<{ message: string }>(`/movies/${movieId}/rate`, { method: "DELETE" }),
    list: () => request<RatedMovie[]>("/users/me/ratings"),
  },
  watch: {
    mark: (movieId: number) =>
      request<WatchHistoryItem>(`/movies/${movieId}/watch`, { method: "POST" }),
    remove: (movieId: number) =>
      request<{ message: string }>(`/movies/${movieId}/watch`, { method: "DELETE" }),
    list: () => request<WatchHistoryItem[]>("/users/me/history"),
  },
  profile: {
    update: (name: string) =>
      request<UserProfile>("/users/me", {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }),
  },
};
