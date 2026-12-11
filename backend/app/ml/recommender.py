"""Hybrid movie recommender.

Pipeline
--------
1. Content-based filtering
   Every movie is converted into a weighted text document containing genres,
   keywords, director, cast and overview. A TF-IDF matrix captures which terms
   distinguish each title, and cosine similarity measures how close two films
   are in that feature space. A user profile is the weighted centroid of the
   films they liked, their explicit genre picks, and films they watched.

2. Collaborative filtering
   A user-item rating matrix is built from all ratings. Ratings are mean-centred
   per viewer and cosine similarity between viewers (a Pearson-style measure)
   identifies neighbours with similar taste. Neighbour ratings are combined
   into a predicted rating for unseen films. A confidence-aware blend avoids
   over-trusting predictions supported by only one neighbour.

3. Hybrid ranking
   Content similarity, collaborative predictions, audience quality and
   popularity are blended with dynamic weights. Collaborative weight grows as
   the current user supplies more ratings. With too little data the engine
   gracefully falls back to content signals or a quality/popularity cold-start.
"""
from __future__ import annotations

import math
import re
import threading
from dataclasses import dataclass

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Movie, Rating, User, UserPreference
from ..serializers import serialize_movie


def _label_token(value: str) -> str:
    token = re.sub(r"[^a-z0-9]+", "_", value.lower()).strip("_")
    return token or "unknown"


def _feature_document(movie: Movie) -> str:
    genres = [f"genre_{_label_token(genre.name)}" for genre in movie.genres]
    keywords = [f"keyword_{_label_token(keyword)}" for keyword in movie.keyword_list]
    cast = [f"actor_{_label_token(name)}" for name in movie.cast[:5]]
    director = f"director_{_label_token(movie.director)}"
    # Genre and keyword tokens are repeated to give them more weight, mirroring
    # the importance of genre affinity for entertainment recommendations.
    parts = (
        genres * 4
        + keywords * 2
        + [director] * 2
        + cast
        + [movie.overview, movie.tagline]
    )
    return " ".join(part for part in parts if part)


@dataclass
class CatalogModel:
    movie_ids: tuple[int, ...]
    index_by_id: dict[int, int]
    titles: dict[int, str]
    genres: dict[int, tuple[str, ...]]
    vectorizer: TfidfVectorizer
    matrix: object
    similarity: np.ndarray


_CATALOG_LOCK = threading.Lock()
_CATALOG_FINGERPRINT: tuple | None = None
_CATALOG_MODEL: CatalogModel | None = None


def _build_catalog_model(movies: list[Movie]) -> CatalogModel:
    ids = tuple(movie.id for movie in movies)
    fingerprint = tuple(
        (
            movie.id,
            movie.title,
            movie.overview,
            movie.release_year,
            tuple(genre.name for genre in movie.genres),
            tuple(movie.keyword_list),
            tuple(movie.cast),
            movie.director,
        )
        for movie in movies
    )
    global _CATALOG_FINGERPRINT, _CATALOG_MODEL
    with _CATALOG_LOCK:
        if _CATALOG_MODEL is not None and _CATALOG_FINGERPRINT == fingerprint:
            return _CATALOG_MODEL
        vectorizer = TfidfVectorizer(
            stop_words="english",
            ngram_range=(1, 2),
            min_df=1,
            max_features=8000,
            sublinear_tf=True,
        )
        documents = [_feature_document(movie) for movie in movies]
        matrix = vectorizer.fit_transform(documents)
        similarity = cosine_similarity(matrix)
        np.fill_diagonal(similarity, 0.0)
        model = CatalogModel(
            movie_ids=ids,
            index_by_id={movie_id: index for index, movie_id in enumerate(ids)},
            titles={movie.id: movie.title for movie in movies},
            genres={
                movie.id: tuple(genre.name for genre in movie.genres) for movie in movies
            },
            vectorizer=vectorizer,
            matrix=matrix,
            similarity=similarity,
        )
        _CATALOG_FINGERPRINT = fingerprint
        _CATALOG_MODEL = model
        return model


def _minmax(values: np.ndarray, floor: float = 0.0) -> np.ndarray:
    if values.size == 0:
        return values
    low = float(np.min(values))
    high = float(np.max(values))
    if math.isclose(low, high):
        return np.clip(values, floor, 1.0)
    normalized = (values - low) / (high - low)
    return floor + (1.0 - floor) * normalized


def _bayesian_quality(movies: list[Movie]) -> np.ndarray:
    """IMDb-style weighted rating so a handful of 10s cannot top the charts."""
    if not movies:
        return np.array([])
    ratings = np.array([movie.vote_average for movie in movies], dtype=float)
    counts = np.array([movie.vote_count for movie in movies], dtype=float)
    global_mean = float(np.mean(ratings))
    prior_count = 8_000.0
    return (counts * ratings + prior_count * global_mean) / (counts + prior_count)


class RecommendationEngine:
    def __init__(self, db: Session, user: User):
        self.db = db
        self.user = user
        self.movies = db.scalars(select(Movie).order_by(Movie.id)).all()
        self.movie_by_id = {movie.id: movie for movie in self.movies}
        self.catalog = _build_catalog_model(self.movies)
        self.user_ratings = {
            rating.movie_id: rating.rating
            for rating in db.scalars(select(Rating).where(Rating.user_id == user.id)).all()
        }
        self.rating_records = db.scalars(
            select(Rating).where(Rating.user_id == user.id)
        ).all()
        from ..models import WatchHistory

        self.watched_ids = set(
            db.scalars(
                select(WatchHistory.movie_id).where(WatchHistory.user_id == user.id)
            ).all()
        )
        preferred = db.scalars(
            select(UserPreference)
            .where(UserPreference.user_id == user.id)
            .order_by(UserPreference.id)
        ).all()
        self.preferred_genres = [
            preference.genre.name for preference in preferred if preference.genre
        ]
        self.quality = _bayesian_quality(self.movies)
        self.quality_norm = _minmax(self.quality)
        self.popularity_norm = _minmax(
            np.array([movie.popularity for movie in self.movies], dtype=float)
        )
        self._content_raw: np.ndarray | None = None
        self._content_sources: dict[int, tuple[int, float]] = {}
        self._cf_cache: dict[int, dict] | None = None
        self._has_content_signals = bool(
            self.user_ratings or self.watched_ids or self.preferred_genres
        )

    # ------------------------------------------------------------------
    # Content-based filtering
    # ------------------------------------------------------------------
    def _content_signal(self) -> np.ndarray | None:
        """Build a TF-IDF user profile and return cosine scores for all movies."""
        if self._content_raw is not None:
            return self._content_raw
        if not self._has_content_signals:
            return None

        profile = None
        liked_indices: list[int] = []
        disliked_indices: list[int] = []

        weighted_rows: list[tuple[int, float]] = []
        for movie_id, rating in self.user_ratings.items():
            index = self.catalog.index_by_id.get(movie_id)
            if index is None:
                continue
            if rating >= 4:
                weighted_rows.append((index, float(rating - 3)))
                liked_indices.append(index)
            elif rating == 3:
                weighted_rows.append((index, 0.15))
            else:
                disliked_indices.append(index)
        # An unrated watch is a weak-positive signal. It should never outweigh
        # an explicit rating of four or five stars.
        for movie_id in self.watched_ids:
            if movie_id in self.user_ratings:
                continue
            index = self.catalog.index_by_id.get(movie_id)
            if index is not None:
                weighted_rows.append((index, 0.35))

        for index, weight in weighted_rows:
            contribution = self.catalog.matrix[index] * weight
            profile = contribution if profile is None else profile + contribution

        if self.preferred_genres:
            genre_text = " ".join(
                f"genre_{_label_token(genre)}" for genre in self.preferred_genres
            ) * 3
            genre_vector = self.catalog.vectorizer.transform([genre_text])
            # Explicit genre choices carry less weight than actual 5-star
            # ratings, but they solve the prefs-only cold-start case.
            profile = genre_vector * 1.4 if profile is None else profile + genre_vector * 1.4

        if profile is None:
            return None

        content_scores = cosine_similarity(profile, self.catalog.matrix).ravel()

        if disliked_indices:
            disliked_profile = sum(
                (self.catalog.matrix[index] for index in disliked_indices[1:]),
                self.catalog.matrix[disliked_indices[0]],
            )
            dislike_scores = cosine_similarity(
                disliked_profile, self.catalog.matrix
            ).ravel()
            content_scores = content_scores - 0.16 * dislike_scores

        content_scores = np.clip(content_scores, 0.0, None)

        # Remember the strongest liked-movie source for natural explanations.
        if liked_indices:
            for index, movie in enumerate(self.movies):
                similarities = self.catalog.similarity[index, liked_indices]
                best_pos = int(np.argmax(similarities))
                best_similarity = float(similarities[best_pos])
                if best_similarity > 0.035:
                    source_index = liked_indices[best_pos]
                    source_id = self.movies[source_index].id
                    self._content_sources[movie.id] = (source_id, best_similarity)

        self._content_raw = content_scores
        return content_scores

    # ------------------------------------------------------------------
    # Collaborative filtering
    # ------------------------------------------------------------------
    def _collaborative_signal(self) -> dict[int, dict]:
        """User-based CF with mean centring and confidence-aware neighbours."""
        if self._cf_cache is not None:
            return self._cf_cache
        self._cf_cache = {}
        if len(self.user_ratings) < 3:
            return self._cf_cache

        rows = self.db.execute(
            select(Rating.user_id, Rating.movie_id, Rating.rating)
        ).all()
        if not rows:
            return self._cf_cache
        frame = pd.DataFrame(rows, columns=["user_id", "movie_id", "rating"])
        matrix = frame.pivot_table(
            index="user_id", columns="movie_id", values="rating", aggfunc="mean"
        )
        matrix = matrix.reindex(columns=[movie.id for movie in self.movies])
        if self.user.id not in matrix.index or len(matrix.index) < 2:
            return self._cf_cache

        rated_mask = matrix.notna()
        means = matrix.mean(axis=1, skipna=True)
        centred = matrix.sub(means, axis=0).where(rated_mask, 0.0).fillna(0.0)
        similarity = cosine_similarity(centred)
        current_row = int(matrix.index.get_loc(self.user.id))
        similarities = similarity[current_row].copy()
        similarities[current_row] = -1.0

        # Neighbours need more than a single coincidental overlap once the
        # active user has a reasonable rating history.
        current_rated_mask = rated_mask.loc[self.user.id]
        overlap = rated_mask.loc[:, current_rated_mask[current_rated_mask].index].sum(axis=1)
        candidate_indices = [
            i
            for i in range(len(matrix.index))
            if i != current_row and similarities[i] > 0.02
        ]
        enough_overlap = [
            i for i in candidate_indices if overlap.iloc[i] >= 2
        ]
        if len(enough_overlap) >= 2:
            candidate_indices = enough_overlap
        candidate_indices.sort(key=lambda i: similarities[i], reverse=True)
        neighbors = candidate_indices[:15]
        if not neighbors:
            return self._cf_cache

        user_mean = float(means.loc[self.user.id])
        top_weight_total = float(np.sum(np.abs(similarities[neighbors]))) or 1.0
        neighbor_means = means.iloc[neighbors]
        neighbor_ratings = matrix.iloc[neighbors]
        neighbor_mask = rated_mask.iloc[neighbors]
        neighbor_weights = similarities[neighbors]

        for movie in self.movies:
            column = neighbor_ratings[movie.id]
            mask = neighbor_mask[movie.id]
            available = np.asarray(mask, dtype=bool)
            if not available.any():
                continue
            weights = neighbor_weights[available]
            ratings = np.asarray(column[available], dtype=float)
            neighbour_means = np.asarray(neighbor_means[available], dtype=float)
            denominator = float(np.sum(np.abs(weights)))
            if denominator < 1e-9:
                continue
            prediction = user_mean + float(
                np.sum(weights * (ratings - neighbour_means))
            ) / denominator
            coverage = min(
                float(np.sum(np.abs(weights))) / top_weight_total,
                float(available.sum()) / 4.0,
            )
            normalized = float(np.clip((prediction - 1.0) / 4.0, 0.0, 1.0))
            self._cf_cache[movie.id] = {
                "score": normalized,
                "prediction": float(np.clip(prediction, 1.0, 5.0)),
                "neighbor_count": int(available.sum()),
                "confidence": float(np.clip(coverage, 0.0, 1.0)),
            }
        return self._cf_cache

    # ------------------------------------------------------------------
    # Reasons and recommendations
    # ------------------------------------------------------------------
    def _reason(
        self,
        movie: Movie,
        algorithm: str,
        cf_detail: dict | None,
        matched_genres: list[str],
    ) -> str:
        reasons: list[str] = []
        if algorithm == "popular":
            reasons.append("Trending with movie fans")
            reasons.append(f"Rated {movie.vote_average:.1f}★ by audiences")
            return " · ".join(reasons)

        source = self._content_sources.get(movie.id)
        if source:
            source_movie = self.movie_by_id.get(source[0])
            if source_movie:
                reasons.append(f"Because you liked {source_movie.title}")

        if cf_detail and cf_detail["score"] >= 0.56:
            count = cf_detail["neighbor_count"]
            reasons.append(
                f"Loved by {count} viewer{'s' if count != 1 else ''} with similar taste"
            )

        if matched_genres and len(reasons) < 2:
            genre_text = " & ".join(matched_genres[:2])
            reasons.append(f"Matches your {genre_text} taste")

        if not reasons:
            if movie.vote_average >= 8.0:
                reasons.append(f"Critically acclaimed · {movie.vote_average:.1f}★")
            elif self.preferred_genres:
                genre_text = " & ".join(self.preferred_genres[:2])
                reasons.append(f"A strong fit for your {genre_text} picks")
            else:
                reasons.append("Popular on CineMatch right now")

        if len(reasons) == 1:
            reasons.append(f"{movie.vote_average:.1f}★ audience rating")
        return " · ".join(reasons[:2])

    def recommend(self, limit: int = 12, include_watched: bool = False) -> dict:
        candidates = [
            movie
            for movie in self.movies
            if include_watched
            or (movie.id not in self.watched_ids and movie.id not in self.user_ratings)
        ]
        if not candidates:
            candidates = self.movies

        content_scores = self._content_signal()
        cf_scores = self._collaborative_signal()
        cold_start = content_scores is None and not cf_scores
        candidate_ids = [movie.id for movie in candidates]

        if content_scores is not None:
            raw_content = np.array(
                [
                    content_scores[self.catalog.index_by_id[movie.id]]
                    if movie.id in self.catalog.index_by_id
                    else 0.0
                    for movie in candidates
                ]
            )
            content_norm = _minmax(raw_content, floor=0.05)
        else:
            raw_content = np.zeros(len(candidates))
            content_norm = np.zeros(len(candidates))

        # Dynamic weighting: collaborative evidence becomes more trustworthy as
        # the active viewer rates more films. Content remains the anchor.
        rating_count = len(self.user_ratings)
        if cold_start:
            weights = {"content": 0.0, "cf": 0.0, "quality": 0.55, "popularity": 0.45}
        elif cf_scores:
            cf_weight = min(0.58, 0.20 + max(0, rating_count - 3) * 0.045)
            weights = {
                "content": 1.0 - cf_weight - 0.08,
                "cf": cf_weight,
                "quality": 0.08,
                "popularity": 0.0,
            }
        else:
            weights = {"content": 0.75, "cf": 0.0, "quality": 0.15, "popularity": 0.10}

        scored = []
        for index, movie in enumerate(candidates):
            catalog_index = self.catalog.index_by_id.get(movie.id, 0)
            cf_detail = cf_scores.get(movie.id)
            parts: list[tuple[float, float]] = []
            if content_scores is not None and weights["content"] > 0:
                parts.append((float(content_norm[index]), weights["content"]))
            if cf_detail and weights["cf"] > 0:
                parts.append((float(cf_detail["score"]), weights["cf"]))
            if weights["quality"] > 0:
                parts.append((float(self.quality_norm[catalog_index]), weights["quality"]))
            if weights["popularity"] > 0:
                parts.append(
                    (float(self.popularity_norm[catalog_index]), weights["popularity"])
                )
            total_weight = sum(weight for _, weight in parts)
            combined = (
                sum(value * weight for value, weight in parts) / total_weight
                if total_weight
                else 0.0
            )
            # A light popularity prior prevents obscure titles from dominating
            # a user's profile merely because they share niche keywords.
            combined = combined * 0.96 + float(self.popularity_norm[catalog_index]) * 0.04
            scored.append((combined, index, movie, cf_detail))

        scored.sort(key=lambda item: item[0], reverse=True)

        items = []
        for combined, index, movie, cf_detail in scored[:limit]:
            matched_genres = [
                genre.name
                for genre in movie.genres
                if genre.name in self.preferred_genres
            ]
            if cold_start:
                algorithm = "popular"
            elif cf_detail and weights["cf"] > 0 and content_scores is not None:
                algorithm = "hybrid"
            elif cf_detail and weights["cf"] > 0:
                algorithm = "collaborative"
            else:
                algorithm = "content"
            match_score = int(round(57 + 42 * float(np.clip(combined, 0, 1))))
            serialized = serialize_movie(
                movie,
                self.user_ratings.get(movie.id),
                movie.id in self.watched_ids,
            )
            items.append(
                {
                    "movie": serialized,
                    "match_score": max(51, min(99, match_score)),
                    "reason": self._reason(movie, algorithm, cf_detail, matched_genres),
                    "algorithm": algorithm,
                    "content_score": round(float(content_norm[index]), 3),
                    "collaborative_score": round(
                        float(cf_detail["score"]) if cf_detail else 0.0, 3
                    ),
                    "predicted_rating": (
                        round(float(cf_detail["prediction"]), 1) if cf_detail else None
                    ),
                }
            )

        liked_titles = [
            movie.title
            for movie in sorted(
                (self.movie_by_id[movie_id] for movie_id in self.user_ratings if self.user_ratings[movie_id] >= 4 and movie_id in self.movie_by_id),
                key=lambda m: self.user_ratings[m.id],
                reverse=True,
            )[:4]
        ]
        if cold_start:
            summary = (
                "Cold-start fallback · audience score and current popularity. "
                "Rate a few movies to unlock personalized content and collaborative signals."
            )
        elif cf_scores:
            summary = (
                "Hybrid model · TF-IDF content similarity + user-user collaborative filtering "
                "with audience-quality weighting."
            )
        else:
            summary = (
                "Content-based model · TF-IDF cosine similarity across genres, keywords, cast "
                "and descriptions. Rate three or more movies to add collaborative filtering."
            )
        return {
            "items": items,
            "algorithm_summary": summary,
            "cold_start": cold_start,
            "based_on": {
                "rated_count": rating_count,
                "watched_count": len(self.watched_ids),
                "favorite_genres": self.preferred_genres,
                "liked_titles": liked_titles,
                "cf_available": bool(cf_scores),
            },
            "weights": {key: round(value, 3) for key, value in weights.items()},
        }

    # ------------------------------------------------------------------
    # Similar titles and browse helpers
    # ------------------------------------------------------------------
    def similar(
        self,
        seed_movie: Movie,
        limit: int = 8,
        exclude_seed: bool = True,
        apply_user_exclusions: bool = True,
    ) -> list[dict]:
        seed_index = self.catalog.index_by_id.get(seed_movie.id)
        if seed_index is None:
            return []
        raw = self.catalog.similarity[seed_index].copy()

        seed_genres = {genre.name for genre in seed_movie.genres}
        # Genre overlap adds a small explicit boost on top of description,
        # keyword, cast and director similarity.
        for index, movie in enumerate(self.movies):
            movie_genres = {genre.name for genre in movie.genres}
            if seed_genres and movie_genres:
                raw[index] += 0.06 * (
                    len(seed_genres & movie_genres) / len(seed_genres | movie_genres)
                )

        excluded = {seed_movie.id} if exclude_seed else set()
        if apply_user_exclusions:
            excluded |= self.watched_ids | set(self.user_ratings.keys())

        ranked = sorted(
            (
                (float(raw[index]), index, movie)
                for index, movie in enumerate(self.movies)
                if movie.id not in excluded
            ),
            key=lambda item: item[0],
            reverse=True,
        )
        top = ranked[:limit]
        if not top:
            return []
        highest = max(top[0][0], 1e-9)
        items = []
        for similarity_value, _, movie in top:
            relative = float(np.clip(similarity_value / highest, 0.0, 1.0))
            shared = sorted(
                seed_genres & {genre.name for genre in movie.genres}
            )
            if shared:
                reason = f"Shares {', '.join(shared[:2])} with {seed_movie.title}"
            else:
                reason = f"Viewers drawn to {seed_movie.title} also enjoy this pick"
            items.append(
                {
                    "movie": serialize_movie(
                        movie,
                        self.user_ratings.get(movie.id),
                        movie.id in self.watched_ids,
                    ),
                    "match_score": max(58, min(98, int(round(58 + 40 * relative)))),
                    "reason": reason,
                    "algorithm": "content",
                    "content_score": round(relative, 3),
                    "collaborative_score": 0.0,
                    "predicted_rating": None,
                }
            )
        return items

    def trending(self, limit: int = 12) -> list[Movie]:
        return sorted(
            self.movies, key=lambda movie: movie.popularity, reverse=True
        )[:limit]

    def top_rated(self, limit: int = 12) -> list[Movie]:
        ranked = sorted(
            zip(self.quality.tolist(), self.movies),
            key=lambda item: item[0],
            reverse=True,
        )
        return [movie for _, movie in ranked[:limit]]

    def because_you_liked(self, limit: int = 8) -> tuple[Movie | None, list[dict], str]:
        liked = [rating for rating in self.rating_records if rating.rating >= 4]
        seed: Movie | None = None
        if liked:
            latest = max(liked, key=lambda rating: (rating.rating, rating.updated_at))
            seed = self.movie_by_id.get(latest.movie_id)
            if seed:
                return seed, self.similar(seed, limit=limit), "Because you liked"
        if self.preferred_genres:
            preferred = set(self.preferred_genres)
            choices = [
                movie
                for movie in self.movies
                if movie.id not in self.watched_ids
                and movie.id not in self.user_ratings
                and preferred & {genre.name for genre in movie.genres}
            ]
            if choices:
                seed = max(choices, key=lambda movie: movie.vote_average)
                return seed, self.similar(seed, limit=limit), "More like"
        if self.rating_records:
            top = max(self.rating_records, key=lambda rating: rating.rating)
            seed = self.movie_by_id.get(top.movie_id)
            if seed:
                return seed, self.similar(seed, limit=limit), "More like"
        available = [
            movie
            for movie in self.movies
            if movie.id not in self.watched_ids and movie.id not in self.user_ratings
        ]
        if available:
            seed = max(available, key=lambda movie: movie.vote_average)
            return seed, self.similar(seed, limit=limit), "Trending near"
        return None, [], "Because you liked"
