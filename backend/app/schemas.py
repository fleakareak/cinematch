"""Pydantic request/response models and validation rules."""
from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

COMMON_PASSWORDS = {
    "password",
    "password1",
    "password123",
    "12345678",
    "123456789",
    "qwerty123",
    "letmein1",
    "iloveyou",
    "admin123",
    "welcome1",
    "cinematch",
}


def _clean_name(value: str) -> str:
    value = " ".join(value.split())
    if not value:
        raise ValueError("Name cannot be blank")
    if any(ord(character) < 32 for character in value):
        raise ValueError("Name cannot contain control characters")
    return value


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return _clean_name(value)

    @field_validator("password")
    @classmethod
    def strong_password(cls, value: str) -> str:
        if value.lower() in COMMON_PASSWORDS:
            raise ValueError("That password is too common. Choose a unique passphrase.")
        if not any(character.isalpha() for character in value) or not any(
            character.isdigit() for character in value
        ):
            raise ValueError("Password must include at least one letter and one number.")
        return value


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class GenreOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    accent: str


class UserProfileOut(BaseModel):
    id: int
    name: str
    email: str
    avatar_color: str
    created_at: datetime
    favorite_genres: list[GenreOut] = []
    stats: dict = {}


class AuthOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfileOut


class PreferenceUpdateIn(BaseModel):
    genre_ids: list[int] = Field(default_factory=list, max_length=20)


class RatingIn(BaseModel):
    rating: int = Field(ge=1, le=5, description="Star rating from 1 to 5")


class MovieOut(BaseModel):
    id: int
    title: str
    overview: str
    tagline: str
    release_year: int
    runtime: int
    director: str
    cast: list[str]
    keywords: list[str]
    genres: list[str]
    poster_url: str
    backdrop_url: str
    trailer_url: str
    vote_average: float
    vote_count: int
    popularity: float
    user_rating: int | None = None
    watched: bool = False
    average_rating: float | None = None
    rating_count: int = 0


class MovieListOut(BaseModel):
    items: list[MovieOut]
    total: int
    limit: int
    offset: int


class RecommendationOut(BaseModel):
    movie: MovieOut
    match_score: int
    reason: str
    algorithm: str
    content_score: float
    collaborative_score: float
    predicted_rating: float | None = None


class RecommendationListOut(BaseModel):
    items: list[RecommendationOut]
    algorithm_summary: str
    cold_start: bool
    based_on: dict
    weights: dict = {}


class SimilarMoviesOut(BaseModel):
    seed: MovieOut
    items: list[RecommendationOut]


class RatedMovieOut(BaseModel):
    movie: MovieOut
    rating: int
    rated_at: datetime


class WatchHistoryItemOut(BaseModel):
    movie: MovieOut
    watched_at: datetime


class DashboardOut(BaseModel):
    user: UserProfileOut
    recommendations: list[RecommendationOut]
    trending: list[MovieOut]
    top_rated: list[MovieOut]
    because_you_liked: dict
    recently_watched: list[WatchHistoryItemOut]
    favorite_genres: list[GenreOut]
    rated_movies: list[RatedMovieOut]
    algorithm: dict


class UpdateProfileIn(BaseModel):
    name: str = Field(min_length=2, max_length=60)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        return _clean_name(value)


class MessageOut(BaseModel):
    message: str
