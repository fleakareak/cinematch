# Security

CineMatch is a self-contained demo application, but its backend is hardened so real
accounts and personal data are not exposed by common attacks. This document describes
the controls and the steps for running it safely on the public internet.

## Implemented controls

### Secrets and cryptography

- **No hardcoded signing key.** If `SECRET_KEY` is not supplied, a random 512-bit key
  is generated once at `backend/.secret_key` (git-ignored, mode `0600`) and reused
  across restarts. An explicitly supplied key must be at least 32 characters or the
  application refuses to start.
- **Signed, revocable access tokens.** Tokens are HMAC-SHA256 signed and include an
  issuer, token type, issue time, expiry and a per-user token version. All tokens for
  an account are invalidated by `POST /api/auth/logout` or by incrementing
  `users.token_version`. Tampered, expired, malformed, oversized and old-format tokens
  are rejected.
- **Strong password storage.** PBKDF2-HMAC-SHA256 with 600,000 iterations and a unique
  128-bit salt per user. Password verification uses a constant-time comparison and
  caps malicious iteration counts.
- **Password policy.** Registration requires 8–128 characters with at least one letter
  and one number. A small common-password deny-list is enforced.
- **No account enumeration through timing.** A failed login for an unknown email still
  performs a full PBKDF2 computation against a dummy hash. Login errors are identical
  for wrong passwords, unknown emails and disabled accounts.

### Abuse and denial-of-service protection

- **Login throttling.** Login, registration and demo login are limited to 20 requests
  per client IP per minute. Repeated failures for the same email + IP enter a
  progressive lockout (30 seconds, doubling up to 5 minutes).
- **Effective demo shutdown.** With `ALLOW_DEMO_LOGIN=false`, the demo account is
  rejected by the one-click endpoint, by password login, and by token authentication,
  so existing demo sessions stop working immediately. Changing `DEMO_PASSWORD` is
  applied on the next start and revokes all outstanding demo tokens.
- **API rate limits.** Recommendation and dashboard endpoints are limited to 120
  requests per minute per IP; all other API endpoints to 300 per minute. Limits are
  configurable.
- **Request size limits.** `POST`, `PUT`, `PATCH` and `DELETE` bodies larger than
  64 KiB are rejected with `413`, including chunked requests.
- **Bounded inputs.** Search length, genre count/name length, year ranges, page size
  and pagination offsets are validated. `LIKE` wildcards in search text are escaped.
- **No stack traces.** Unexpected errors return a generic JSON message; details are
  written only to the server log.

### Authorization and data integrity

- Every preference, rating, watch-history, recommendation and profile operation is
  scoped to the authenticated user. No endpoint accepts a user ID from the client.
- Seeded synthetic viewers exist only as collaborative-filtering data. They have
  random passwords and are deactivated, so they cannot be used to poison ratings.
- SQLite foreign-key enforcement is enabled on every connection, and rating values are
  constrained to 1–5 at both the schema and database levels.
- SQL is always parameterized through SQLAlchemy; user values are never interpolated
  into query text.

### Browser and transport hardening

- Security headers on every response: Content-Security-Policy, `X-Frame-Options:
  DENY`, `X-Content-Type-Options: nosniff`, Referrer-Policy, Permissions-Policy,
  Cross-Origin-Opener-Policy and Cross-Origin-Resource-Policy.
- `Cache-Control: no-store` on all API responses so tokens and personal data are not
  left in shared caches.
- HSTS when requests arrive over HTTPS.
- Trusted-host validation blocks Host-header attacks and DNS rebinding.
- CORS is restricted to explicit development origins; no wildcard is accepted.
  Cross-origin cookies are not used (`allow_credentials=False`).
- Unknown `/api/*` routes return a generic JSON 404 instead of leaking the SPA.
- Validation errors return field locations and messages but never echo submitted
  values such as passwords.

### Startup validation

Invalid secrets, CORS origins, host lists or numeric limits stop startup with a clear
error rather than running with unsafe settings.

## Production checklist

1. Use a strong `SECRET_KEY` (or let `.secret_key` be generated and include it in
   backups). Never commit it.
2. Set `ALLOWED_HOSTS` to the exact public hostname(s). Set `CORS_ORIGINS` only when
   the frontend is served from a different origin.
3. Serve the app behind an HTTPS reverse proxy and set `HTTPS_ONLY=true`. Run Uvicorn
   with `--proxy-headers --forwarded-allow-ips=<proxy-ip>`; set
   `TRUST_PROXY_HEADERS=true` only if that trusted proxy overwrites
   `X-Forwarded-For`.
4. Change `DEMO_PASSWORD` or set `ALLOW_DEMO_LOGIN=false` (which also blocks
   password and token access to the demo account). Set `ALLOW_REGISTRATION=false`
   if accounts are managed manually.
5. Set `ENABLE_DOCS=false` to remove `/docs` and `/openapi.json`.
6. Keep `backend/movie_reco.db`, `backend/.env` and `backend/.secret_key` private.
   They are excluded by `.gitignore`.
7. Back up the database and secret key; losing the key invalidates all sessions.
8. For more than one worker or instance, replace the in-memory rate limiter and login
   guard in `backend/app/security.py` with shared storage (for example Redis), so
   limits and lockouts apply across processes.

## Token storage note

The SPA stores its bearer token in `localStorage`. This keeps deployment simple and
works without cross-site cookies, but any XSS vulnerability could read the token. React
escapes rendered content and the CSP restricts scripts to same-origin files. If you
add third-party scripts, user-generated HTML or embeds, review and tighten the CSP in
`backend/app/security.py` before relaxing it.

## Reporting

This is an educational project with no production user data. If you find a problem,
open a private security advisory on GitHub rather than a public issue with exploit
details.
