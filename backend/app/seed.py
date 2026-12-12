"""Populate SQLite with a rich, deterministic demo catalogue and viewer ratings.

Synthetic viewer ratings are not shown as recommendations. They provide the
collaborative-filtering neighbourhood that a real platform would accumulate
over time. Alex (the demo account) has a realistic taste profile already set up.
"""
from __future__ import annotations

import json
import random
import secrets
from datetime import datetime, timedelta, timezone
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .auth import hash_password, verify_password
from .config import DEMO_EMAIL, DEMO_PASSWORD
from .database import SessionLocal, init_db
from .models import (
    Genre,
    Movie,
    Rating,
    User,
    UserPreference,
    WatchHistory,
)

APP_DIR = Path(__file__).resolve().parent
MOVIES_FILE = APP_DIR / "data" / "movies.json"
POSTER_MANIFEST_FILE = APP_DIR / "data" / "poster_manifest.json"
POSTERS_DIR = APP_DIR.parent / "static" / "posters"

GENRE_ACCENTS = {
    "Action": "#f97316",
    "Adventure": "#f59e0b",
    "Animation": "#ec4899",
    "Comedy": "#eab308",
    "Crime": "#a855f7",
    "Drama": "#f43f5e",
    "Family": "#22c55e",
    "Fantasy": "#8b5cf6",
    "Horror": "#dc2626",
    "Music": "#06b6d4",
    "Mystery": "#6366f1",
    "Romance": "#fb7185",
    "Sci-Fi": "#0ea5e9",
    "Thriller": "#f97316",
    "War": "#64748b",
    "Western": "#b45309",
}

DEMO_NAME = "Alex Morgan"
DEMO_GENRES = ["Sci-Fi", "Thriller", "Drama"]
DEMO_RATINGS = {
    "Inception": 5,
    "The Matrix": 5,
    "Interstellar": 5,
    "The Dark Knight": 5,
    "Parasite": 4,
    "Se7en": 4,
    "The Prestige": 4,
    "Dune": 4,
    "Arrival": 5,
    "La La Land": 4,
    "The Shawshank Redemption": 4,
    "Blade Runner 2049": 5,
    "A Quiet Place": 2,
}
DEMO_EXTRA_WATCHED = [
    "Dune: Part Two",
    "Oppenheimer",
    "Everything Everywhere All at Once",
    "Whiplash",
]

PERSONAS = [
    ("Maya Chen", ["Romance", "Drama", "Animation", "Fantasy"]),
    ("Liam Carter", ["Action", "Adventure", "Sci-Fi"]),
    ("Sofia Reyes", ["Horror", "Mystery", "Thriller"]),
    ("Noah Brooks", ["Comedy", "Crime", "Drama"]),
    ("Emma Laurent", ["Animation", "Family", "Fantasy", "Comedy"]),
    ("Ethan Walsh", ["Action", "Thriller", "War", "Crime"]),
    ("Ava Patel", ["Drama", "Romance", "Mystery"]),
    ("Lucas Kim", ["Sci-Fi", "Action", "Adventure", "Thriller"]),
    ("Isabella Rossi", ["Crime", "Drama", "Thriller"]),
    ("Mia Thompson", ["Animation", "Family", "Comedy", "Fantasy"]),
    ("James Okafor", ["War", "Drama", "Action", "Western"]),
    ("Hana Sato", ["Animation", "Romance", "Fantasy", "Drama"]),
    ("Oliver Grant", ["Sci-Fi", "Mystery", "Drama", "Thriller"]),
    ("Nora Hassan", ["Drama", "Romance", "Comedy"]),
    ("Theo Martin", ["Adventure", "Fantasy", "Action", "Family"]),
]

PERSONA_COLORS = [
    "#f97316", "#ec4899", "#38bdf8", "#a855f7", "#22c55e", "#facc15",
    "#fb7185", "#2dd4bf", "#8b5cf6", "#f59e0b", "#64748b", "#06b6d4",
    "#10b981", "#e11d48", "#84cc16",
]


def find_poster(slug: str, manifest: dict[str, str]) -> str:
    if slug in manifest:
        return manifest[slug]
    candidates = sorted(POSTERS_DIR.glob(f"{slug}.*"))
    if candidates:
        return f"/static/posters/{candidates[0].name}"
    return ""


def create_users(db: Session) -> tuple[User, list[User]]:
    # Synthetic viewers exist only to power collaborative filtering. Their
    # password is intentionally random and their accounts are disabled, so the
    # seeded ratings cannot be manipulated by signing in as a viewer.
    synthetic_password = hash_password(secrets.token_urlsafe(48))
    demo = User(
        name=DEMO_NAME,
        email=DEMO_EMAIL,
        hashed_password=hash_password(DEMO_PASSWORD),
        avatar_color="#f97316",
        is_active=True,
    )
    db.add(demo)
    synthetic: list[User] = []
    for index, (name, _) in enumerate(PERSONAS):
        user = User(
            name=name,
            email=f"viewer{index + 1}@cinematch.app",
            hashed_password=synthetic_password,
            avatar_color=PERSONA_COLORS[index % len(PERSONA_COLORS)],
            is_active=False,
        )
        db.add(user)
        synthetic.append(user)
    db.flush()
    return demo, synthetic


def add_preferences(db: Session, user: User, genre_names: list[str], genres: dict[str, Genre]) -> None:
    for name in genre_names:
        genre = genres.get(name)
        if genre:
            db.add(UserPreference(user_id=user.id, genre_id=genre.id))


def add_rating(
    db: Session,
    user: User,
    movie: Movie,
    value: int,
    created_at: datetime,
) -> None:
    db.add(
        Rating(
            user_id=user.id,
            movie_id=movie.id,
            rating=value,
            created_at=created_at,
            updated_at=created_at,
        )
    )
    db.add(
        WatchHistory(
            user_id=user.id,
            movie_id=movie.id,
            watched_at=created_at + timedelta(hours=2),
        )
    )


def sync_demo_password(db: Session) -> None:
    """Apply a changed DEMO_PASSWORD to an existing database.

    Changing the environment variable must not leave the old known password
    active. A password change also revokes outstanding demo sessions.
    """
    demo = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if demo is None or verify_password(DEMO_PASSWORD, demo.hashed_password):
        return
    demo.hashed_password = hash_password(DEMO_PASSWORD)
    demo.token_version = (demo.token_version or 0) + 1
    db.commit()


def seed_database(db: Session) -> bool:
    """Seed once. Returns True when data was inserted."""
    if db.scalar(select(Movie.id).limit(1)) is not None:
        return False

    movies_data = json.loads(MOVIES_FILE.read_text(encoding="utf-8"))
    manifest = {}
    if POSTER_MANIFEST_FILE.exists():
        manifest = json.loads(POSTER_MANIFEST_FILE.read_text(encoding="utf-8"))

    genres: dict[str, Genre] = {}
    for name, accent in GENRE_ACCENTS.items():
        genre = Genre(name=name, accent=accent)
        db.add(genre)
        genres[name] = genre
    db.flush()

    movies: dict[str, Movie] = {}
    for item in movies_data:
        movie = Movie(
            title=item["title"],
            overview=item["overview"],
            tagline=item["tagline"],
            release_year=item["year"],
            runtime=item["runtime"],
            director=item["director"],
            cast_names=json.dumps(item["cast"]),
            keywords=json.dumps(item["keywords"]),
            poster_url=find_poster(item["slug"], manifest),
            backdrop_url="",  # The UI derives a cinematic backdrop from the poster.
            trailer_url=f"https://www.youtube.com/results?search_query={item['title'].replace(' ', '+')}+official+trailer",
            vote_average=item["vote_average"],
            vote_count=item["vote_count"],
            popularity=item["popularity"],
            genres=[genres[genre] for genre in item["genres"] if genre in genres],
        )
        db.add(movie)
        movies[item["title"]] = movie
    db.flush()

    demo, synthetic = create_users(db)
    add_preferences(db, demo, DEMO_GENRES, genres)

    now = datetime.now(timezone.utc)
    for title, rating_value in DEMO_RATINGS.items():
        movie = movies.get(title)
        if movie:
            days_ago = 6 + (len(DEMO_RATINGS) - list(DEMO_RATINGS).index(title)) * 3
            add_rating(db, demo, movie, rating_value, now - timedelta(days=days_ago))
    for offset, title in enumerate(DEMO_EXTRA_WATCHED):
        if title in movies:
            db.add(
                WatchHistory(
                    user_id=demo.id,
                    movie_id=movies[title].id,
                    watched_at=now - timedelta(days=offset + 1, hours=3),
                )
            )

    # Deterministic synthetic ratings for a working user-user collaborative filter.
    for index, ((name, preferred), user) in enumerate(zip(PERSONAS, synthetic)):
        add_preferences(db, user, preferred, genres)
        rng = random.Random(301 + index * 17)
        preferred_set = set(preferred)
        sampled: list[Movie] = []
        for movie in movies.values():
            movie_genres = {genre.name for genre in movie.genres}
            overlap = len(movie_genres & preferred_set)
            ratio = overlap / max(len(movie_genres), 1)
            if ratio >= 0.5:
                probability = 0.86
            elif overlap > 0:
                probability = 0.34
            else:
                probability = 0.035
            if rng.random() > probability:
                continue
            if ratio >= 0.65:
                value = rng.choices([5, 4, 3], weights=[4, 5, 1], k=1)[0]
            elif overlap > 0:
                value = rng.choices([5, 4, 3, 2], weights=[1, 3, 4, 1], k=1)[0]
            else:
                value = rng.choices([3, 2, 1], weights=[2, 4, 1], k=1)[0]
            sampled.append(movie)
            add_rating(db, user, movie, value, now - timedelta(days=rng.randint(8, 280)))
        # Ensure every persona has enough signal for user-user similarity.
        if len(sampled) < 9:
            for movie in list(movies.values()):
                movie_genres = {genre.name for genre in movie.genres}
                if movie in sampled:
                    continue
                if movie_genres & preferred_set:
                    value = rng.choices([4, 3, 2], weights=[4, 3, 1], k=1)[0]
                    sampled.append(movie)
                    add_rating(db, user, movie, value, now - timedelta(days=rng.randint(30, 200)))
                    if len(sampled) >= 9:
                        break

    db.commit()
    return True


def run_seed() -> None:
    init_db()
    with SessionLocal() as db:
        inserted = seed_database(db)
    print("Seed data inserted." if inserted else "Database already contains movies; skipped seeding.")


if __name__ == "__main__":
    run_seed()
