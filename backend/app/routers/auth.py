"""Authentication endpoints."""
from __future__ import annotations

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from ..auth import CurrentUser, DbSession, create_access_token, hash_password, verify_password
from ..config import DEMO_EMAIL
from ..models import User
from ..schemas import AuthOut, LoginIn, RegisterIn, UserProfileOut
from ..serializers import get_profile

router = APIRouter(prefix="/auth", tags=["Authentication"])

AVATAR_COLORS = ["#f97316", "#0ea5e9", "#ec4899", "#22c55e", "#a855f7", "#eab308"]


def _auth_response(user: User, db) -> dict:
    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": get_profile(db, user),
    }


@router.post("/register", response_model=AuthOut, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterIn, db: DbSession) -> dict:
    email = payload.email.lower().strip()
    existing = db.scalar(select(User).where(User.email == email))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    user = User(
        name=payload.name,
        email=email,
        hashed_password=hash_password(payload.password),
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
def login(payload: LoginIn, db: DbSession) -> dict:
    email = payload.email.lower().strip()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
        )
    return _auth_response(user, db)


@router.post("/demo", response_model=AuthOut)
def demo_login(db: DbSession) -> dict:
    """One-click access to the pre-populated sample viewer."""
    user = db.scalar(select(User).where(User.email == DEMO_EMAIL))
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Demo profile is not available. Restart the server to seed the database.",
        )
    return _auth_response(user, db)


@router.get("/me", response_model=UserProfileOut)
def me(user: CurrentUser, db: DbSession) -> dict:
    return get_profile(db, user)
