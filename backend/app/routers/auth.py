"""Authentication endpoints with anti-enumeration and brute-force protection."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..auth import (
    DUMMY_PASSWORD_HASH,
    CurrentUser,
    DbSession,
    create_access_token,
    hash_password,
    verify_password,
)
from ..config import ALLOW_DEMO_LOGIN, ALLOW_REGISTRATION, DEMO_EMAIL
from ..models import User
from ..schemas import AuthOut, LoginIn, MessageOut, RegisterIn, UserProfileOut
from ..security import client_ip, login_guard
from ..serializers import get_profile

router = APIRouter(prefix="/auth", tags=["Authentication"])

AVATAR_COLORS = ["#f97316", "#0ea5e9", "#ec4899", "#22c55e", "#a855f7", "#eab308"]


def _auth_response(user: User, db) -> dict:
    return {
        "access_token": create_access_token(user.id, user.token_version),
        "token_type": "bearer",
        "user": get_profile(db, user),
    }


def _login_key(request: Request, email: str) -> str:
    return f"{client_ip(request.scope)}|{email}"


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: DbSession) -> dict:
    if not ALLOW_REGISTRATION:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="New account registration is currently disabled.",
        )
    email = payload.email.lower().strip()
    # Hash before the uniqueness check so duplicate and new registrations take
    # similar time and cannot be distinguished by response timing.
    password_hash = hash_password(payload.password)
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = User(
        name=payload.name,
        email=email,
        hashed_password=password_hash,
        avatar_color=AVATAR_COLORS[len(email) % len(AVATAR_COLORS)],
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An account with this email already exists.")
    db.refresh(user)
    return _auth_response(user, db)


@router.post("/login", response_model=AuthOut)
def login(payload: LoginIn, request: Request, db: DbSession) -> dict:
    email = payload.email.lower().strip()
    key = _login_key(request, email)

    retry_after = login_guard.retry_after(key)
    if retry_after > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many failed sign-in attempts. Please try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    user = db.scalar(select(User).where(User.email == email))
    # Inactive, missing and disabled-demo accounts all use the dummy hash so
    # they follow the same PBKDF2 path as a normal password check.
    demo_blocked = not ALLOW_DEMO_LOGIN and email == DEMO_EMAIL
    stored_hash = (
        user.hashed_password
        if user is not None and user.is_active and not demo_blocked
        else DUMMY_PASSWORD_HASH
    )
    password_ok = verify_password(payload.password, stored_hash)

    if user is None or not password_ok or not user.is_active or demo_blocked:
        login_guard.record_failure(key)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    login_guard.clear(key)
    return _auth_response(user, db)


@router.post("/demo", response_model=AuthOut)
def demo_login(db: DbSession) -> dict:
    """One-click access to the pre-populated sample viewer."""
    if not ALLOW_DEMO_LOGIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo login is disabled on this deployment.",
        )
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Demo profile is not available. Restart the server to seed the database.",
        )
    return _auth_response(user, db)


@router.get("/me", response_model=UserProfileOut)
def me(user: CurrentUser, db: DbSession) -> dict:
    return get_profile(db, user)


@router.post("/logout", response_model=MessageOut)
def logout(user: CurrentUser, db: DbSession) -> dict:
    """Revoke every outstanding token for this account."""
    user.token_version = (user.token_version or 0) + 1
    db.commit()
    return {"message": "Signed out. All issued tokens are now invalid."}
