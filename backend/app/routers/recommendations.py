"""Personalized recommendations and the composed dashboard payload."""
from __future__ import annotations

from fastapi import APIRouter, Query
from sqlalchemy import delete
from sqlalchemy.orm import Session

from ..auth import CurrentUser, DbSession
from ..ml.recommender import RecommendationEngine
from ..models import Recommendation, User
from ..schemas import DashboardOut, RecommendationListOut
from ..serializers import (
    get_profile,
    get_user_context,
    rated_movies,
    recently_watched,
    serialize_movie,
)

router = APIRouter(tags=["Recommendations"])


def _persist_recommendations(db: Session, user: User, items: list[dict]) -> None:
    """Store the latest recommendation snapshot for audit/debugging and caching."""
    db.execute(delete(Recommendation).where(Recommendation.user_id == user.id))
    for item in items:
        db.add(
            Recommendation(
                user_id=user.id,
                movie_id=item["movie"]["id"],
                score=float(item["match_score"]),
                content_score=float(item["content_score"]),
                collaborative_score=float(item["collaborative_score"]),
                algorithm=item["algorithm"],
                reason=item["reason"],
            )
        )
    db.commit()


@router.get("/recommendations", response_model=RecommendationListOut)
def get_recommendations(
    user: CurrentUser,
    db: DbSession,
    limit: int = Query(12, ge=1, le=30),
    include_watched: bool = Query(False),
) -> dict:
    engine = RecommendationEngine(db, user)
    result = engine.recommend(limit=limit, include_watched=include_watched)
    _persist_recommendations(db, user, result["items"])
    return result


@router.get("/dashboard", response_model=DashboardOut)
def get_dashboard(
    user: CurrentUser,
    db: DbSession,
    recommendation_limit: int = Query(12, ge=4, le=24),
) -> dict:
    engine = RecommendationEngine(db, user)
    recommendation_result = engine.recommend(limit=recommendation_limit)
    _persist_recommendations(db, user, recommendation_result["items"])

    ratings, watched = get_user_context(db, user)
    profile = get_profile(db, user)

    trending = engine.trending(12)
    top_rated = engine.top_rated(12)
    seed, because_items, headline = engine.because_you_liked(limit=8)

    return {
        "user": profile,
        "recommendations": recommendation_result["items"],
        "trending": [
            serialize_movie(movie, ratings.get(movie.id), movie.id in watched)
            for movie in trending
        ],
        "top_rated": [
            serialize_movie(movie, ratings.get(movie.id), movie.id in watched)
            for movie in top_rated
        ],
        "because_you_liked": {
            "headline": f"{headline} {seed.title}" if seed else headline,
            "seed_movie": (
                serialize_movie(seed, ratings.get(seed.id), seed.id in watched)
                if seed
                else None
            ),
            "items": because_items,
        },
        "recently_watched": recently_watched(db, user, limit=10),
        "favorite_genres": profile["favorite_genres"],
        "rated_movies": rated_movies(db, user, limit=30),
        "algorithm": {
            "summary": recommendation_result["algorithm_summary"],
            "cold_start": recommendation_result["cold_start"],
            "weights": recommendation_result.get("weights", {}),
            "based_on": recommendation_result["based_on"],
        },
    }
