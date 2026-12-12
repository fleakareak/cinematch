"""Password hashing and signed access tokens.

Passwords use PBKDF2-HMAC-SHA256 with a per-user random salt and a high
iteration count. Tokens are HMAC-signed JSON payloads with an expiry, issuer,
type and per-user version so they can be revoked.
"""
from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import secrets
import time
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .config import ALLOW_DEMO_LOGIN, DEMO_EMAIL, SECRET_KEY, TOKEN_EXPIRE_DAYS
from .database import get_db
from .models import User

PBKDF2_ITERATIONS = 600_000
PBKDF2_MIN_ITERATIONS = 100_000
PBKDF2_MAX_ITERATIONS = 2_000_000
MAX_TOKEN_LENGTH = 4096
TOKEN_TYPE = "access"
TOKEN_ISSUER = "cinematch"
TOKEN_LIFETIME_SECONDS = TOKEN_EXPIRE_DAYS * 24 * 60 * 60
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS
    )
    return f"pbkdf2_sha256${PBKDF2_ITERATIONS}${salt}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        algorithm, iterations, salt, expected = stored.split("$", 3)
        rounds = int(iterations)
        if algorithm != "pbkdf2_sha256":
            return False
        if not PBKDF2_MIN_ITERATIONS <= rounds <= PBKDF2_MAX_ITERATIONS:
            return False
        digest = hashlib.pbkdf2_hmac(
            "sha256",
            password.encode("utf-8"),
            salt.encode("utf-8"),
            rounds,
        )
        return hmac.compare_digest(digest.hex(), expected)
    except (ValueError, TypeError):
        return False


# Performing a real PBKDF2 check for unknown emails keeps response timing from
# revealing whether an account exists.
DUMMY_PASSWORD_HASH = hash_password(secrets.token_urlsafe(32))


def _b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode("ascii").rstrip("=")


def _b64decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


@dataclass(frozen=True)
class AccessToken:
    user_id: int
    token_version: int


def create_access_token(user_id: int, token_version: int = 0) -> str:
    now = int(time.time())
    payload = {
        "sub": int(user_id),
        "ver": int(token_version),
        "typ": TOKEN_TYPE,
        "iss": TOKEN_ISSUER,
        "iat": now,
        "exp": now + TOKEN_LIFETIME_SECONDS,
    }
    encoded = _b64encode(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    signature = hmac.new(
        SECRET_KEY.encode("utf-8"), encoded.encode("ascii"), hashlib.sha256
    ).digest()
    return f"{encoded}.{_b64encode(signature)}"


def decode_access_token(token: str) -> AccessToken | None:
    if not token or len(token) > MAX_TOKEN_LENGTH:
        return None
    try:
        parts = token.split(".")
        if len(parts) != 2:
            return None
        encoded, signature = parts
        expected = hmac.new(
            SECRET_KEY.encode("utf-8"), encoded.encode("ascii"), hashlib.sha256
        ).digest()
        supplied = _b64decode(signature)
        if not hmac.compare_digest(supplied, expected):
            return None

        payload = json.loads(_b64decode(encoded))
        if not isinstance(payload, dict):
            return None
        if payload.get("typ") != TOKEN_TYPE or payload.get("iss") != TOKEN_ISSUER:
            return None

        now = int(time.time())
        expires_at = int(payload.get("exp", 0))
        issued_at = int(payload.get("iat", 0))
        if expires_at <= now or issued_at > now + 60:
            return None
        if not 0 < expires_at - issued_at <= TOKEN_LIFETIME_SECONDS + 300:
            return None

        user_id = int(payload["sub"])
        token_version = int(payload.get("ver", 0))
        if user_id <= 0 or token_version < 0:
            return None
        return AccessToken(user_id=user_id, token_version=token_version)
    except (
        ValueError,
        TypeError,
        KeyError,
        UnicodeError,
        json.JSONDecodeError,
        binascii.Error,
    ):
        return None


def _user_from_credentials(
    credentials: HTTPAuthorizationCredentials | None, db: Session
) -> User | None:
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    token = decode_access_token(credentials.credentials)
    if token is None:
        return None
    user = db.get(User, token.user_id)
    if user is None or not user.is_active:
        return None
    # Disabling demo login must also invalidate demo sessions and block password
    # login, not just hide the one-click button.
    if not ALLOW_DEMO_LOGIN and user.email == DEMO_EMAIL:
        return None
    if user.token_version != token.token_version:
        return None
    return user


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    user = _user_from_credentials(credentials, db)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def get_optional_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User | None:
    """Useful for endpoints that work for guests but enrich data for signed-in users."""
    return _user_from_credentials(credentials, db)


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_optional_user)]
DbSession = Annotated[Session, Depends(get_db)]
