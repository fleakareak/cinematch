"""Shared response serializers with per-user state enrichment."""
from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Movie, Rating, User, UserPreference, WatchHistory


def get_user_context(
    db: Session, user: User | None
) -> tuple[dict[int, int], set[int]]:
    """Return {movie_id: user_rating} and a set of watched movie ids."""
    if user is None:
        return {}, set()
    ratings = {
        rating.movie_id: rating.rating
        for rating in db.scalars(select(Rating).where(Rating.user_id == user.id)).all()
    }
    watched = set(
        db.scalars(
            select(WatchHistory.movie_id).where(WatchHistory.user_id == user.id)
        ).all()
    )
    return ratings, watched


def serialize_movie(
    movie: Movie,
    user_rating: int | None = None,
    watched: bool = False,
) -> dict:
    return {
        "id": movie.id,
        "title": movie.title,
        "overview": movie.overview,
        "tagline": movie.tagline,
        "release_year": movie.release_year,
        "runtime": movie.runtime,
        "director": movie.director,
        "cast": movie.cast,
        "keywords": movie.keyword_list,
        "genres": [genre.name for genre in movie.genres],
        "poster_url": movie.poster_url,
        "backdrop_url": movie.backdrop_url or movie.poster_url,
        "trailer_url": movie.trailer_url,
        "vote_average": round(movie.vote_average, 1),
        "vote_count": movie.vote_count,
        "popularity": movie.popularity,
        "user_rating": user_rating,
        "watched": watched,
        "average_rating": round(movie.vote_average, 1),
        "rating_count": movie.vote_count,
    }


def get_profile(db: Session, user: User) -> dict:
    preferred = db.scalars(
        select(UserPreference)
        .where(UserPreference.user_id == user.id)
        .order_by(UserPreference.id)
    ).all()
    favorite_genres = [
        {"id": preference.genre.id, "name": preference.genre.name, "accent": preference.genre.accent}
        for preference in preferred
        if preference.genre is not None
    ]
    rated_count = db.scalar(
        select(func.count(Rating.id)).where(Rating.user_id == user.id)
    ) or 0
    watched_count = db.scalar(
        select(func.count(WatchHistory.id)).where(WatchHistory.user_id == user.id)
    ) or 0
    average_rating = db.scalar(
        select(func.avg(Rating.rating)).where(Rating.user_id == user.id)
    )
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "avatar_color": user.avatar_color,
        "created_at": user.created_at,
        "favorite_genres": favorite_genres,
        "stats": {
            "rated_count": rated_count,
            "watched_count": watched_count,
            "favorite_genre_count": len(favorite_genres),
            "average_rating": round(float(average_rating), 1) if average_rating else None,
        },
    }


def recently_watched(db: Session, user: User, limit: int = 10) -> list[dict]:
    ratings, _ = get_user_context(db, user)
    entries = db.scalars(
        select(WatchHistory)
        .where(WatchHistory.user_id == user.id)
        .order_by(WatchHistory.watched_at.desc())
        .limit(limit)
    ).all()
    return [
        {
            "movie": serialize_movie(
                entry.movie, ratings.get(entry.movie_id), True
            ),
            "watched_at": entry.watched_at,
        }
        for entry in entries
    ]


def rated_movies(db: Session, user: User, limit: int = 50) -> list[dict]:
    watched = set(
        db.scalars(
            select(WatchHistory.movie_id).where(WatchHistory.user_id == user.id)
        ).all()
    )
    ratings = db.scalars(
        select(Rating)
        .where(Rating.user_id == user.id)
        .order_by(Rating.updated_at.desc())
        .limit(limit)
    ).all()
    return [
        {
            "movie": serialize_movie(rating.movie, rating.rating, rating.movie_id in watched),
            "rating": rating.rating,
            "rated_at": rating.updated_at,
        }
        for rating in ratings
    ]


def paginated_movies(
    db: Session, movies: list[Movie], user: User | None, total: int, limit: int, offset: int
) -> dict:
    ratings, watched = get_user_context(db, user)
    return {
        "items": [
            serialize_movie(movie, ratings.get(movie.id), movie.id in watched)
            for movie in movies
        ],
        "total": total,
        "limit": limit,
        "offset": offset,
    }
