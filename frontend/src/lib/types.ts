export interface Genre {
  id: number;
  name: string;
  accent: string;
}

export interface UserStats {
  rated_count: number;
  watched_count: number;
  favorite_genre_count: number;
  average_rating: number | null;
}

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  avatar_color: string;
  created_at: string;
  favorite_genres: Genre[];
  stats: UserStats;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: UserProfile;
}

export interface Movie {
  id: number;
  title: string;
  overview: string;
  tagline: string;
  release_year: number;
  runtime: number;
  director: string;
  cast: string[];
  keywords: string[];
  genres: string[];
  poster_url: string;
  backdrop_url: string;
  trailer_url: string;
  vote_average: number;
  vote_count: number;
  popularity: number;
  user_rating: number | null;
  watched: boolean;
  average_rating: number | null;
  rating_count: number;
}

export interface Recommendation {
  movie: Movie;
  match_score: number;
  reason: string;
  algorithm: "hybrid" | "content" | "collaborative" | "popular";
  content_score: number;
  collaborative_score: number;
  predicted_rating: number | null;
}

export interface MovieListResponse {
  items: Movie[];
  total: number;
  limit: number;
  offset: number;
}

export interface RecommendationResponse {
  items: Recommendation[];
  algorithm_summary: string;
  cold_start: boolean;
  based_on: {
    rated_count: number;
    watched_count: number;
    favorite_genres: string[];
    liked_titles: string[];
    cf_available: boolean;
  };
  weights: Record<string, number>;
}

export interface RatedMovie {
  movie: Movie;
  rating: number;
  rated_at: string;
}

export interface WatchHistoryItem {
  movie: Movie;
  watched_at: string;
}

export interface DashboardData {
  user: UserProfile;
  recommendations: Recommendation[];
  trending: Movie[];
  top_rated: Movie[];
  because_you_liked: {
    headline: string;
    seed_movie: Movie | null;
    items: Recommendation[];
  };
  recently_watched: WatchHistoryItem[];
  favorite_genres: Genre[];
  rated_movies: RatedMovie[];
  algorithm: {
    summary: string;
    cold_start: boolean;
    weights: Record<string, number>;
    based_on: RecommendationResponse["based_on"];
  };
}

export interface MovieFilters {
  search?: string;
  genres?: string[];
  year_from?: number;
  year_to?: number;
  min_rating?: number;
  sort?: "popularity" | "rating" | "release_date" | "title";
  limit?: number;
  offset?: number;
}
