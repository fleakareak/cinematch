"""User preferences, ratings, watch history and profile endpoints."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Query, status
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from ..auth import CurrentUser, DbSession
from ..models import Genre, Movie, Rating, UserPreference, WatchHistory
from ..schemas import (
    GenreOut,
    MessageOut,
    PreferenceUpdateIn,
    RatedMovieOut,
    RatingIn,
    UpdateProfileIn,
    UserProfileOut,
    WatchHistoryItemOut,
)
from ..serializers import (
    get_profile,
    get_user_context,
    rated_movies as get_rated_movies,
    recently_watched,
    serialize_movie,
)

router = APIRouter(tags=["User library"])


def _require_movie(db, movie_id: int) -> Movie:
    movie = db.get(Movie, movie_id)
    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found.")
    return movie


def _ensure_watched(db, user_id: int, movie_id: int) -> WatchHistory:
    entry = db.scalar(
        select(WatchHistory).where(
            WatchHistory.user_id == user_id, WatchHistory.movie_id == movie_id
        )
    )
    if entry is None:
        entry = WatchHistory(user_id=user_id, movie_id=movie_id)
        db.add(entry)
        db.flush()
    return entry


@router.get("/users/preferences", response_model=list[GenreOut])
def my_preferences(user: CurrentUser, db: DbSession) -> list[dict]:
    profile = get_profile(db, user)
    return profile["favorite_genres"]


@router.put("/users/preferences", response_model=UserProfileOut)
def update_preferences(
    payload: PreferenceUpdateIn, user: CurrentUser, db: DbSession
) -> dict:
    unique_ids = list(dict.fromkeys(payload.genre_ids))
    genres = []
    if unique_ids:
        genres = list(db.scalars(select(Genre).where(Genre.id.in_(unique_ids))).all())
        if len(genres) != len(unique_ids):
            raise HTTPException(
                status_code=400, detail="One or more selected genres do not exist."
            )
    db.execute(delete(UserPreference).where(UserPreference.user_id == user.id))
    for genre in genres:
        db.add(UserPreference(user_id=user.id, genre_id=genre.id))
    db.commit()
    return get_profile(db, user)


@router.patch("/users/me", response_model=UserProfileOut)
def update_profile(payload: UpdateProfileIn, user: CurrentUser, db: DbSession) -> dict:
    user.name = " ".join(payload.name.split())
    if not user.name:
        raise HTTPException(status_code=422, detail="Name cannot be blank.")
    db.commit()
    db.refresh(user)
    return get_profile(db, user)


@router.get("/users/me/ratings", response_model=list[RatedMovieOut])
def list_my_ratings(
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(60, ge=1, le=100),
) -> list[dict]:
    return get_rated_movies(db, user, limit=limit)


@router.post("/movies/{movie_id}/rate", response_model=RatedMovieOut)
def rate_movie(
    movie_id: int, payload: RatingIn, user: CurrentUser, db: DbSession
) -> dict:
    movie = _require_movie(db, movie_id)
    rating = db.scalar(
        select(Rating).where(Rating.user_id == user.id, Rating.movie_id == movie_id)
    )
    now = datetime.now(timezone.utc)
    if rating is None:
        rating = Rating(
            user_id=user.id,
            movie_id=movie_id,
            rating=payload.rating,
            created_at=now,
            updated_at=now,
        )
        db.add(rating)
    else:
        rating.rating = payload.rating
        rating.updated_at = now
    # Rating a movie means you have seen it; keep watch history consistent.
    _ensure_watched(db, user.id, movie_id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="This movie could not be rated. Try again.")
    db.refresh(rating)
    ratings, watched = get_user_context(db, user)
    return {
        "movie": serialize_movie(movie, ratings.get(movie.id), movie.id in watched),
        "rating": rating.rating,
        "rated_at": rating.updated_at,
    }


@router.delete("/movies/{movie_id}/rate", response_model=MessageOut)
def remove_rating(movie_id: int, user: CurrentUser, db: DbSession) -> dict:
    _require_movie(db, movie_id)
    rating = db.scalar(
        select(Rating).where(Rating.user_id == user.id, Rating.movie_id == movie_id)
    )
    if rating is None:
        raise HTTPException(status_code=404, detail="You have not rated this movie.")
    db.delete(rating)
    db.commit()
    return {"message": "Rating removed."}


@router.get("/users/me/history", response_model=list[WatchHistoryItemOut])
def list_watch_history(
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(60, ge=1, le=100),
) -> list[dict]:
    return recently_watched(db, user, limit=limit)


@router.post("/movies/{movie_id}/watch", response_model=WatchHistoryItemOut)
def mark_watched(movie_id: int, user: CurrentUser, db: DbSession) -> dict:
    movie = _require_movie(db, movie_id)
    entry = _ensure_watched(db, user.id, movie_id)
    db.commit()
    db.refresh(entry)
    ratings, watched = get_user_context(db, user)
    return {
        "movie": serialize_movie(movie, ratings.get(movie.id), movie.id in watched),
        "watched_at": entry.watched_at,
    }


@router.delete("/movies/{movie_id}/watch", response_model=MessageOut)
def remove_from_history(movie_id: int, user: CurrentUser, db: DbSession) -> dict:
    _require_movie(db, movie_id)
    entry = db.scalar(
        select(WatchHistory).where(
            WatchHistory.user_id == user.id, WatchHistory.movie_id == movie_id
        )
    )
    if entry is not None:
        db.delete(entry)
        db.commit()
    return {"message": "Removed from watch history."}


@router.get("/users/me/history/count")
def watch_history_count(user: CurrentUser, db: DbSession) -> dict:
    _, watched = get_user_context(db, user)
    return {"count": len(watched)}
