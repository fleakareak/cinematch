"""FastAPI application entry point."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.httpsredirect import HTTPSRedirectMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware

from .config import (
    ALLOWED_HOSTS,
    ALLOW_DEMO_LOGIN,
    ALLOW_REGISTRATION,
    CORS_ORIGINS,
    ENABLE_DOCS,
    FRONTEND_DIST,
    HTTPS_ONLY,
    STATIC_DIR,
)
from .database import SessionLocal, init_db
from .routers import auth, movies, recommendations, users
from .security import (
    RateLimitMiddleware,
    RequestBodyLimitMiddleware,
    SecurityHeadersMiddleware,
)
from .seed import seed_database, sync_demo_password

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("cinematch")


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    with SessionLocal() as db:
        inserted = seed_database(db)
        sync_demo_password(db)
    logger.info(
        "CineMatch ready%s",
        " (sample catalogue seeded)" if inserted else "",
    )
    logger.info(
        "Security: docs=%s https_only=%s demo_login=%s registration=%s"
        " hosts=%s cors_origins=%s",
        ENABLE_DOCS,
        HTTPS_ONLY,
        ALLOW_DEMO_LOGIN,
        ALLOW_REGISTRATION,
        ",".join(ALLOWED_HOSTS),
        ",".join(CORS_ORIGINS) or "same-origin only",
    )
    yield


app = FastAPI(
    title="CineMatch API",
    description=(
        "Movie recommendation API powered by TF-IDF content similarity, "
        "user-user collaborative filtering and a dynamic hybrid ranking model."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

# Middleware is executed from the last-added to the first-added. Security
# headers are added last so even rejections from the limits below are covered.
app.add_middleware(RequestBodyLimitMiddleware)
app.add_middleware(RateLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Accept", "Authorization", "Content-Type"],
    max_age=600,
)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)
if HTTPS_ONLY:
    app.add_middleware(HTTPSRedirectMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

STATIC_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

app.include_router(auth.router, prefix="/api")
app.include_router(movies.router, prefix="/api")
app.include_router(users.router, prefix="/api")
app.include_router(recommendations.router, prefix="/api")


@app.get("/api/health", tags=["System"])
def health() -> dict:
    return {"status": "ok", "service": "cinematch-api"}


@app.api_route(
    "/api/{rest:path}",
    methods=["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"],
    include_in_schema=False,
)
def api_not_found(rest: str) -> dict:
    """Keep unknown API calls as JSON 404s instead of the SPA fallback page."""
    raise HTTPException(status_code=404, detail="API route not found.")


@app.exception_handler(StarletteHTTPException)
async def http_exception_handler(_: Request, exc: StarletteHTTPException):
    detail = exc.detail if isinstance(exc.detail, str) else "Request failed."
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": detail},
        headers=getattr(exc, "headers", None),
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    """Return field locations and messages without echoing submitted values.

    Pydantic's default error payload includes the raw input, which can expose a
    password back to the caller and into client-side error reporting.
    """
    errors = [
        {
            "loc": [str(part) for part in error.get("loc", ())],
            "msg": error.get("msg", "Invalid value."),
            "type": error.get("type", "value_error"),
        }
        for error in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": errors})


@app.exception_handler(Exception)
async def unhandled_exception_handler(_: Request, exc: Exception):
    logger.exception("Unhandled API error", exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. Please try again."},
    )


class SPAStaticFiles(StaticFiles):
    """Serve the built React app and fall back to index.html for client routes."""

    async def get_response(self, path: str, scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code == 404:
                return await super().get_response("index.html", scope)
            raise


if FRONTEND_DIST.exists():
    app.mount("/", SPAStaticFiles(directory=FRONTEND_DIST, html=True), name="frontend")
