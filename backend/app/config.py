"""Application configuration.

All values can be overridden with environment variables (or a backend/.env file).
"""
from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(BACKEND_DIR / 'movie_reco.db').as_posix()}",
)
SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production-cinematch-secret")
TOKEN_EXPIRE_DAYS = int(os.getenv("TOKEN_EXPIRE_DAYS", "7"))
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
    ).split(",")
    if origin.strip()
]
STATIC_DIR = BACKEND_DIR / "static"
POSTERS_DIR = STATIC_DIR / "posters"
FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"
DEMO_EMAIL = os.getenv("DEMO_EMAIL", "demo@cinematch.app")
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo1234")
