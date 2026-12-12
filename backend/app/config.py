"""Application configuration.

All values can be overridden with environment variables (or a backend/.env file).
Security-sensitive settings are validated at import time so a misconfigured
deployment fails closed instead of silently running unprotected.
"""
from __future__ import annotations

import os
import secrets
import time
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _int_env(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise RuntimeError(f"{name} must be an integer.") from exc
    if not minimum <= value <= maximum:
        raise RuntimeError(f"{name} must be between {minimum} and {maximum}.")
    return value


def _load_secret_key() -> str:
    """Return the token-signing key, generating a local one when unset.

    A hardcoded default in source control would let anyone forge bearer tokens.
    Instead we create a cryptographically random key at ``backend/.secret_key``
    (git-ignored) the first time the app runs, and reuse it on later restarts.
    """
    configured = (os.getenv("SECRET_KEY") or "").strip()
    if configured:
        if len(configured) < 32:
            raise RuntimeError(
                "SECRET_KEY must be at least 32 characters. Generate one with "
                '`python -c "import secrets; print(secrets.token_urlsafe(48))"`.'
            )
        return configured

    secret_file = BACKEND_DIR / ".secret_key"
    for _ in range(10):
        try:
            stored = secret_file.read_text(encoding="utf-8").strip()
        except FileNotFoundError:
            stored = ""
        if len(stored) >= 32:
            return stored

        candidate = secrets.token_urlsafe(64)
        try:
            descriptor = os.open(
                secret_file,
                os.O_WRONLY | os.O_CREAT | os.O_EXCL,
                0o600,
            )
        except FileExistsError:
            # Another worker may be creating the file right now; retry.
            time.sleep(0.05)
            continue
        try:
            with os.fdopen(descriptor, "w", encoding="utf-8", newline="\n") as handle:
                handle.write(candidate)
        except Exception:
            try:
                secret_file.unlink()
            except OSError:
                pass
            raise
        try:
            os.chmod(secret_file, 0o600)
        except OSError:
            pass
        return candidate

    raise RuntimeError(
        "Could not create backend/.secret_key. Set SECRET_KEY to a random "
        "string of at least 32 characters."
    )


def _parse_origins(raw: str) -> list[str]:
    origins: list[str] = []
    for value in raw.split(","):
        candidate = value.strip().rstrip("/")
        if not candidate:
            continue
        parsed = urlsplit(candidate)
        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.netloc
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
        ):
            raise RuntimeError(f"CORS_ORIGINS contains an invalid origin: {candidate!r}")
        origin = f"{parsed.scheme}://{parsed.netloc}".lower()
        if origin not in origins:
            origins.append(origin)
    return origins


def _parse_hosts(raw: str) -> list[str]:
    hosts: list[str] = []
    for value in raw.split(","):
        host = value.strip().lower()
        if not host:
            continue
        if host == "*":
            raise RuntimeError(
                "ALLOWED_HOSTS cannot be '*' — list the exact hostnames this "
                "deployment answers on."
            )
        if host not in hosts:
            hosts.append(host)
    if not hosts:
        raise RuntimeError("ALLOWED_HOSTS must contain at least one hostname.")
    return hosts


DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"sqlite:///{(BACKEND_DIR / 'movie_reco.db').as_posix()}",
)
SECRET_KEY = _load_secret_key()
TOKEN_EXPIRE_DAYS = _int_env("TOKEN_EXPIRE_DAYS", 7, 1, 30)
CORS_ORIGINS = _parse_origins(
    os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173",
    )
)
ALLOWED_HOSTS = _parse_hosts(
    os.getenv("ALLOWED_HOSTS", "127.0.0.1,localhost,testserver")
)
STATIC_DIR = BACKEND_DIR / "static"
POSTERS_DIR = STATIC_DIR / "posters"
FRONTEND_DIST = BACKEND_DIR.parent / "frontend" / "dist"
DEMO_EMAIL = os.getenv("DEMO_EMAIL", "demo@cinematch.app").strip().lower()
DEMO_PASSWORD = os.getenv("DEMO_PASSWORD", "demo1234").strip()
if not DEMO_EMAIL or "@" not in DEMO_EMAIL:
    raise RuntimeError("DEMO_EMAIL must be a valid email address.")
if not 8 <= len(DEMO_PASSWORD) <= 128:
    raise RuntimeError("DEMO_PASSWORD must be between 8 and 128 characters.")

# Feature switches for hardened deployments.
ALLOW_DEMO_LOGIN = _env_bool("ALLOW_DEMO_LOGIN", True)
ALLOW_REGISTRATION = _env_bool("ALLOW_REGISTRATION", True)
ENABLE_DOCS = _env_bool("ENABLE_DOCS", True)
HTTPS_ONLY = _env_bool("HTTPS_ONLY", False)
TRUST_PROXY_HEADERS = _env_bool("TRUST_PROXY_HEADERS", False)

# Abuse protection. Limits are per client IP, per one-minute window.
AUTH_RATE_LIMIT_PER_MINUTE = _int_env("AUTH_RATE_LIMIT_PER_MINUTE", 20, 3, 1000)
API_RATE_LIMIT_PER_MINUTE = _int_env("API_RATE_LIMIT_PER_MINUTE", 300, 30, 100_000)
ML_RATE_LIMIT_PER_MINUTE = _int_env("ML_RATE_LIMIT_PER_MINUTE", 120, 10, 10_000)
MAX_REQUEST_BYTES = _int_env("MAX_REQUEST_BYTES", 64 * 1024, 1024, 1024 * 1024)
