"""Catalogue browsing, search, filters and similar-title discovery."""
from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select

from ..auth import CurrentUser, DbSession, OptionalUser
from ..ml.recommender import RecommendationEngine
from ..models import Genre, Movie
from ..schemas import GenreOut, MovieListOut, MovieOut, SimilarMoviesOut
from ..serializers import get_user_context, paginated_movies, serialize_movie

router = APIRouter(prefix="/movies", tags=["Movies"])


@router.get("/genres", response_model=list[GenreOut])
def list_genres(db: DbSession) -> list[Genre]:
    return db.scalars(select(Genre).order_by(Genre.name)).all()


@router.get("/trending", response_model=list[MovieOut])
def trending_movies(
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(12, ge=1, le=30),
) -> list[dict]:
    engine = RecommendationEngine(db, user)
    movies = engine.trending(limit)
    ratings, watched = get_user_context(db, user)
    return [serialize_movie(movie, ratings.get(movie.id), movie.id in watched) for movie in movies]


@router.get("/top-rated", response_model=list[MovieOut])
def top_rated_movies(
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(12, ge=1, le=30),
) -> list[dict]:
    engine = RecommendationEngine(db, user)
    movies = engine.top_rated(limit)
    ratings, watched = get_user_context(db, user)
    return [serialize_movie(movie, ratings.get(movie.id), movie.id in watched) for movie in movies]


@router.get("", response_model=MovieListOut)
def list_movies(
    db: DbSession,
    user: OptionalUser,
    search: str | None = Query(None, max_length=100),
    genres: list[str] = Query(default_factory=list),
    year_from: int | None = Query(None, ge=1900, le=2100),
    year_to: int | None = Query(None, ge=1900, le=2100),
    min_rating: float = Query(0, ge=0, le=10),
    sort: Literal["popularity", "rating", "release_date", "title"] = "popularity",
    limit: int = Query(24, ge=1, le=60),
    offset: int = Query(0, ge=0, le=10_000),
) -> dict:
    if year_from is not None and year_to is not None and year_from > year_to:
        raise HTTPException(status_code=422, detail="year_from cannot be greater than year_to")

    selected_genres: list[str] = []
    for raw in genres:
        for value in raw.split(","):
            cleaned = value.strip()
            if len(cleaned) > 50:
                raise HTTPException(
                    status_code=422,
                    detail="Genre names must be 50 characters or fewer.",
                )
            if cleaned and cleaned not in selected_genres:
                selected_genres.append(cleaned)
    if len(selected_genres) > 8:
        raise HTTPException(status_code=422, detail="Select no more than 8 genres.")

    filters = []
    if search and search.strip():
        # Escape LIKE wildcards so user input is matched literally rather than
        # expanding into patterns that scan the entire catalogue.
        escaped = (
            search.strip()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_")
        )
        filters.append(Movie.title.ilike(f"%{escaped}%", escape="\\"))
    if selected_genres:
        filters.append(Movie.genres.any(Genre.name.in_(selected_genres)))
    if year_from is not None:
        filters.append(Movie.release_year >= year_from)
    if year_to is not None:
        filters.append(Movie.release_year <= year_to)
    if min_rating > 0:
        filters.append(Movie.vote_average >= min_rating)

    total = (
        db.scalar(select(func.count(Movie.id)).where(*filters))
        if filters
        else db.scalar(select(func.count(Movie.id)))
    ) or 0

    order_map = {
        "popularity": (Movie.popularity.desc(), Movie.vote_average.desc()),
        "rating": (Movie.vote_average.desc(), Movie.vote_count.desc()),
        "release_date": (Movie.release_year.desc(), Movie.popularity.desc()),
        "title": (Movie.title.asc(),),
    }
    statement = (
        select(Movie)
        .where(*filters)
        .order_by(*order_map[sort])
        .offset(offset)
        .limit(limit)
    )
    movies = list(db.scalars(statement).all())
    return paginated_movies(db, movies, user, total, limit, offset)


@router.get("/{movie_id}", response_model=MovieOut)
def get_movie(movie_id: int, db: DbSession, user: OptionalUser) -> dict:
    movie = db.get(Movie, movie_id)
    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found.")
    ratings, watched = get_user_context(db, user)
    return serialize_movie(movie, ratings.get(movie.id), movie.id in watched)


@router.get("/{movie_id}/similar", response_model=SimilarMoviesOut)
def similar_movies(
    movie_id: int,
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(8, ge=1, le=20),
) -> dict:
    movie = db.get(Movie, movie_id)
    if movie is None:
        raise HTTPException(status_code=404, detail="Movie not found.")
    engine = RecommendationEngine(db, user)
    items = engine.similar(movie, limit=limit)
    ratings, watched = get_user_context(db, user)
    return {
        "seed": serialize_movie(movie, ratings.get(movie.id), movie.id in watched),
        "items": items,
    }
