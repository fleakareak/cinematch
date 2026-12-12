"""Security middleware: rate limiting, request-size limits and safe headers.

Everything here is dependency-free and process-local. For a multi-worker or
multi-instance deployment, back the rate limiter and login guard with shared
storage (for example Redis) so limits are enforced globally.
"""
from __future__ import annotations

import json
import math
import threading
import time
from collections import deque
from typing import Iterable

from starlette.datastructures import Headers, MutableHeaders
from starlette.types import ASGIApp, Receive, Scope, Send

from .config import (
    API_RATE_LIMIT_PER_MINUTE,
    AUTH_RATE_LIMIT_PER_MINUTE,
    MAX_REQUEST_BYTES,
    ML_RATE_LIMIT_PER_MINUTE,
    TRUST_PROXY_HEADERS,
)

WINDOW_SECONDS = 60

_CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "frame-ancestors 'none'; "
    "object-src 'none'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; "
    "img-src 'self' data: blob:; "
    "connect-src 'self'; "
    "manifest-src 'self'; "
    "worker-src 'self'"
)

_SECURITY_HEADERS: tuple[tuple[str, str], ...] = (
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "DENY"),
    ("X-XSS-Protection", "0"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=()"),
    ("Cross-Origin-Opener-Policy", "same-origin"),
    ("Cross-Origin-Resource-Policy", "same-origin"),
    ("X-Permitted-Cross-Domain-Policies", "none"),
    ("Content-Security-Policy", _CONTENT_SECURITY_POLICY),
)


def client_ip(scope: Scope) -> str:
    """Return the peer address without trusting client-supplied headers.

    Set ``TRUST_PROXY_HEADERS=true`` only when the app is behind a reverse proxy
    that *overwrites* ``X-Forwarded-For``. Otherwise an attacker could spoof the
    header and bypass IP-based throttling.
    """
    if TRUST_PROXY_HEADERS:
        forwarded = Headers(scope=scope).get("x-forwarded-for")
        if forwarded:
            candidate = forwarded.split(",", 1)[0].strip()
            if candidate:
                return candidate[:64]
    client = scope.get("client")
    return str(client[0])[:64] if client else "unknown"


async def _send_json(
    send: Send,
    status_code: int,
    payload: dict,
    extra_headers: Iterable[tuple[bytes, bytes]] = (),
) -> None:
    body = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    headers = [
        (b"content-type", b"application/json"),
        (b"content-length", str(len(body)).encode("ascii")),
        (b"cache-control", b"no-store"),
        *extra_headers,
    ]
    await send({"type": "http.response.start", "status": status_code, "headers": headers})
    await send({"type": "http.response.body", "body": body})


class SecurityHeadersMiddleware:
    """Attach hardened headers to every response, including middleware errors."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        is_api = scope.get("path", "").startswith("/api")
        is_https = scope.get("scheme") == "https"

        async def send_wrapper(message: dict) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for key, value in _SECURITY_HEADERS:
                    headers.setdefault(key, value)
                if is_api:
                    headers.setdefault("Cache-Control", "no-store, max-age=0")
                    headers.setdefault("Pragma", "no-cache")
                    headers.setdefault("Expires", "0")
                if is_https:
                    headers.setdefault(
                        "Strict-Transport-Security",
                        "max-age=31536000",
                    )
            await send(message)

        await self.app(scope, receive, send_wrapper)


class RequestBodyLimitMiddleware:
    """Reject oversized request bodies before endpoints parse them."""

    def __init__(self, app: ASGIApp, max_bytes: int = MAX_REQUEST_BYTES) -> None:
        self.app = app
        self.max_bytes = max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http" or scope.get("method") not in {
            "POST",
            "PUT",
            "PATCH",
            "DELETE",
        }:
            return await self.app(scope, receive, send)

        content_length = Headers(scope=scope).get("content-length")
        if content_length is not None:
            try:
                length = int(content_length)
            except ValueError:
                return await _send_json(
                    send, 400, {"detail": "Invalid Content-Length header."}
                )
            if length < 0:
                return await _send_json(
                    send, 400, {"detail": "Invalid Content-Length header."}
                )
            if length > self.max_bytes:
                return await _send_json(
                    send,
                    413,
                    {"detail": "Request body is too large."},
                )

        chunks: list[bytes] = []
        total = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            chunk = message.get("body", b"")
            total += len(chunk)
            if total > self.max_bytes:
                return await _send_json(
                    send,
                    413,
                    {"detail": "Request body is too large."},
                )
            chunks.append(chunk)
            if not message.get("more_body", False):
                break

        body = b"".join(chunks)
        replayed = False

        async def replay_receive() -> dict:
            nonlocal replayed
            if not replayed:
                replayed = True
                return {"type": "http.request", "body": body, "more_body": False}
            return {"type": "http.disconnect"}

        await self.app(scope, replay_receive, send)


class _SlidingWindow:
    """Thread-safe per-key fixed-capacity sliding window."""

    def __init__(self, limit: int) -> None:
        self.limit = limit
        self._events: dict[str, deque[float]] = {}
        self._lock = threading.Lock()
        self._last_prune = time.monotonic()

    def hit(self, key: str) -> tuple[bool, int, int]:
        """Record a hit and return (allowed, retry_after, remaining)."""
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            events = self._events.setdefault(key, deque())
            while events and events[0] <= now - WINDOW_SECONDS:
                events.popleft()
            if len(events) >= self.limit:
                retry_after = max(1, math.ceil(events[0] + WINDOW_SECONDS - now))
                return False, retry_after, 0
            events.append(now)
            return True, 0, max(0, self.limit - len(events))

    def _prune(self, now: float) -> None:
        if now - self._last_prune < 300 and len(self._events) < 5000:
            return
        stale = [
            key
            for key, events in self._events.items()
            if not events or events[-1] <= now - WINDOW_SECONDS
        ]
        for key in stale:
            self._events.pop(key, None)
        self._last_prune = now


def _rate_limit_bucket(method: str, path: str) -> str | None:
    path = path.rstrip("/") or "/"
    if not path.startswith("/api") or path == "/api/health" or method == "OPTIONS":
        return None
    if method == "POST" and path in {
        "/api/auth/login",
        "/api/auth/register",
        "/api/auth/demo",
    }:
        return "auth"
    if path in {"/api/recommendations", "/api/dashboard"}:
        return "ml"
    return "api"


class RateLimitMiddleware:
    """Per-IP throttling for authentication, ML and general API traffic."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app
        self._windows = {
            "auth": _SlidingWindow(AUTH_RATE_LIMIT_PER_MINUTE),
            "ml": _SlidingWindow(ML_RATE_LIMIT_PER_MINUTE),
            "api": _SlidingWindow(API_RATE_LIMIT_PER_MINUTE),
        }

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)

        method = scope.get("method", "GET")
        bucket = _rate_limit_bucket(method, scope.get("path", ""))
        if bucket is None:
            return await self.app(scope, receive, send)

        window = self._windows[bucket]
        allowed, retry_after, remaining = window.hit(client_ip(scope))
        if not allowed:
            return await _send_json(
                send,
                429,
                {"detail": "Too many requests. Please slow down and try again shortly."},
                extra_headers=[
                    (b"retry-after", str(retry_after).encode("ascii")),
                    (b"x-ratelimit-limit", str(window.limit).encode("ascii")),
                    (b"x-ratelimit-remaining", b"0"),
                ],
            )

        await self.app(scope, receive, send)


class LoginGuard:
    """Progressive lockout for repeated failures against one account + IP.

    Keyed by both email and IP so an attacker cannot lock a victim out of their
    account from an unrelated address.
    """

    def __init__(
        self,
        max_failures: int = 5,
        window_seconds: int = 15 * 60,
        base_delay: int = 30,
        max_delay: int = 5 * 60,
    ) -> None:
        self.max_failures = max_failures
        self.window_seconds = window_seconds
        self.base_delay = base_delay
        self.max_delay = max_delay
        self._failures: dict[str, deque[float]] = {}
        self._lock = threading.Lock()
        self._last_prune = time.monotonic()

    def retry_after(self, key: str) -> int:
        now = time.monotonic()
        with self._lock:
            self._prune(now)
            failures = self._failures.get(key)
            if not failures:
                return 0
            while failures and failures[0] <= now - self.window_seconds:
                failures.popleft()
            if len(failures) < self.max_failures:
                return 0
            exponent = min(len(failures) - self.max_failures, 5)
            delay = min(self.max_delay, self.base_delay * (2**exponent))
            return max(0, math.ceil(delay - (now - failures[-1])))

    def record_failure(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            self._failures.setdefault(key, deque()).append(now)

    def clear(self, key: str) -> None:
        with self._lock:
            self._failures.pop(key, None)

    def _prune(self, now: float) -> None:
        if now - self._last_prune < 300 and len(self._failures) < 5000:
            return
        stale = [
            key
            for key, failures in self._failures.items()
            if not failures or failures[-1] <= now - self.window_seconds
        ]
        for key in stale:
            self._failures.pop(key, None)
        self._last_prune = now


login_guard = LoginGuard()
