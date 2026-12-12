# CineMatch — ML-powered movie recommendations

CineMatch is a complete full-stack movie recommendation app with a dark, cinematic
streaming-platform interface. It learns from explicit star ratings, watch history and
favorite genres, then builds personalized recommendations live with a hybrid
content-based + collaborative-filtering model.

![stack](https://img.shields.io/badge/React-18-61dafb) ![stack](https://img.shields.io/badge/TypeScript-5-3178c6) ![stack](https://img.shields.io/badge/FastAPI-0.167-009688) ![stack](https://img.shields.io/badge/scikit--learn-1.10-f7931e)

![CineMatch dashboard](docs/dashboard.jpg)

## Highlights

- **Dashboard** — greeting, top pick hero, personalised recommendations, "Movies You
  Might Also Like", trending, top rated, recently watched, favorite genres and a live
  view of the algorithm's signal mix.
- **Taste profile** — multi-select favorite genres, editable name, full rating history
  with inline star changes, and live model-status indicators.
- **Ratings & watch history** — 1–5 stars everywhere. Rating a film automatically adds
  it to your watch history. Watched titles are excluded from recommendations by
  default (the API exposes an `include_watched` option).
- **Explore** — title search, multi-genre filters, year range, minimum audience score,
  sorting by popularity / rating / release date / title, and progressive loading.
- **Movie detail** — trailer link, cast, director, keywords, star rating, watched
  state, and a "Movies You Might Also Like" content-similarity rail.
- **Clear explanations** — every recommendation includes a generated reason and match
  score; no recommendations are hardcoded.
- **Demo profile** — one-click login to a viewer with 13 ratings, 17 watched films and
  a Sci-Fi / Thriller / Drama profile, plus 15 synthetic viewers for collaborative
  filtering.
- **75-film bundled catalogue**, 16 genres and local poster artwork. No runtime movie
  API or API key is needed.

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Lucide icons |
| Backend | Python 3.11+, FastAPI, SQLAlchemy 2, Pydantic 2, Uvicorn |
| ML | scikit-learn (TF-IDF, cosine similarity), pandas, NumPy |
| Database | SQLite (SQLAlchemy models; easy to swap via `DATABASE_URL`) |
| Auth | PBKDF2-HMAC-SHA256 password hashes and HMAC-signed bearer tokens |

## Project structure

```text
movie-reco/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, lifespan seeding, SPA/static serving
│   │   ├── config.py            # env-driven configuration
│   │   ├── database.py          # engine, session factory, create_all
│   │   ├── models.py            # users, movies, genres, preferences, ratings, history
│   │   ├── schemas.py           # request/response validation
│   │   ├── serializers.py       # per-user movie/profile serialization
│   │   ├── auth.py              # password hashing + signed tokens
│   │   ├── security.py          # rate limits, body limits, hardening headers
│   │   ├── seed.py              # demo viewer, synthetic viewers, catalogue import
│   │   ├── ml/recommender.py    # TF-IDF, collaborative filtering, hybrid ranking
│   │   ├── routers/             # auth, movies, users, recommendations endpoints
│   │   └── data/
│   │       ├── movies.json      # 75-film catalogue
│   │       └── poster_manifest.json
│   ├── scripts/fetch_posters.py # optional poster downloader (dev-time only)
│   ├── static/posters/          # bundled local poster images
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── pages/               # Auth, Dashboard, Discover, MovieDetail, MyList, Preferences
│   │   ├── components/          # layout, hero, MovieCard, MediaRow, ratings, states…
│   │   ├── hooks/               # library actions + debounce
│   │   ├── lib/                 # API client, types, auth, toasts, utilities
│   │   ├── App.tsx              # routes + protected layout
│   │   ├── main.tsx             # providers
│   │   └── index.css            # Tailwind + design-system classes
│   ├── vite.config.ts           # /api and /static proxy to the backend
│   └── package.json
├── SECURITY.md                  # threat model and production checklist
└── README.md
```

## Quick start

### Prerequisites

- Python **3.11+** (tested with 3.14)
- Node.js **20+** (tested with 24) and npm

### 1. Backend dependencies

From the repository root, in PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r backend/requirements.txt
```

macOS / Linux:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r backend/requirements.txt
```

If PowerShell blocks activation, run the commands with the interpreter directly
(`.\.venv\Scripts\python.exe ...`) or use:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
```

### 2. Build the frontend

```powershell
cd frontend
npm install
npm run build
cd ..
```

### 3. Run the app

```powershell
python -m uvicorn backend.app.main:app --port 8000
```

Open **http://127.0.0.1:8000**.

On first startup the backend creates `backend/movie_reco.db` and seeds the 75-film
catalogue, the demo profile and 15 synthetic viewers. No separate seeding step is
required. (If you prefer to seed explicitly: `python -m backend.app.seed`.)

You can also click **Explore the demo profile**, or sign in with:

```text
Email:    demo@cinematch.app
Password: demo1234
```

Interactive API docs are available at **http://127.0.0.1:8000/docs**.

### Development mode (hot reload)

Run the backend in one terminal:

```powershell
python -m uvicorn backend.app.main:app --reload --port 8000
```

Run Vite in another:

```powershell
cd frontend
npm run dev
```

Open **http://127.0.0.1:5173**. Vite proxies `/api` and `/static` to
`http://127.0.0.1:8000`, so both servers are needed.

### Resetting the demo

Stop the backend, delete `backend/movie_reco.db`, and start it again. The database is
rebuilt and freshly seeded. Ratings and watch history you add are stored in SQLite and
survive restarts until you reset.

## How the recommendation engine works

The implementation lives in `backend/app/ml/recommender.py`. There are no hardcoded
recommendation lists; every score, ranking and reason is computed from the database.

### 1. Content-based filtering

Every film is converted into a weighted text document:

- genre tokens (`genre_sci_fi`, …) repeated 4×
- keyword tokens repeated 2×
- director token repeated 2×
- cast names + tagline + overview

A **TF-IDF vectorizer** (unigrams and bigrams, English stop words, sublinear TF)
turns these documents into vectors. **Cosine similarity** between vectors measures how
close two films are in genre, theme, cast, director and story space.

The user's profile is a weighted centroid of films they rated:

- 4–5 stars: weight `rating - 3` (a 5-star film counts more than a 4-star film)
- 3 stars: small positive weight `0.15`
- 1–2 stars: negative feedback that subtracts a fraction of the disliked profile
- unrated but watched: weak positive weight `0.35`
- explicit favorite genres: a boost vector (useful before any ratings exist)

Candidate content scores are min–max normalized before ranking.

### 2. Collaborative filtering

All user ratings become a sparse user × movie matrix. Each viewer's ratings are
mean-centred, then cosine similarity between centred vectors gives a Pearson-style
taste similarity. The engine selects up to 15 positive-similarity neighbours
(preferring viewers who overlap on at least 2 of your rated films) and predicts ratings
using a weighted average of neighbours' deviations from their own means.

Predictions are normalized to 0–1 and weighted by neighbour coverage so a prediction
supported by one neighbour cannot dominate. This layer activates after the current
user has at least **3 ratings** and requires the seeded synthetic viewers.

### 3. Hybrid ranking

The blend is dynamic:

| Situation | Weights |
| --- | --- |
| No ratings, history or genres (cold start) | quality 55%, popularity 45% |
| Content signals only | content 75%, quality 15%, popularity 10% |
| Ratings ≥ 3 + collaborative neighbours | collaborative grows from ~20% to 58% as ratings increase; content fills the rest; quality 8% |

Audience quality uses a Bayesian weighted rating so a film with few votes cannot top a
film with thousands of strong votes. A 4% popularity prior keeps the output from
leaning entirely into obscure keyword matches. Final match scores map the 0–1 hybrid
score to roughly 51–99%.

Recommendations exclude films you have rated or watched by default. Passing
`include_watched=true` to the recommendations endpoint relaxes that rule. Each result
carries its algorithm (`content`, `collaborative`, `hybrid` or `popular`), component
scores and a natural-language reason generated from the actual signals that fired.

### 4. Similar movies and dashboard rails

- **Similar movies** uses catalogue cosine similarity plus a small genre-overlap
  (Jaccard) boost, excluding the seed film and (by default) the viewer's rated/watched
  titles.
- **"Because you liked…"** selects the viewer's highest-rated recent 4–5 star film;
  if there is none it falls back to the best unwatched favorite-genre film, then the
  top-rated catalogue film, using "More like…" / "Trending near…" wording so the
  explanation stays accurate.
- **Trending** is ordered by stored popularity. **Top rated** uses the Bayesian
  quality score.

## API overview

All personalized endpoints require `Authorization: Bearer <token>`. `/api/movies`
and `/api/movies/{id}` accept optional auth and return richer per-user fields when a
token is supplied.

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service health |
| POST | `/api/auth/register` | Create account, returns token + profile |
| POST | `/api/auth/login` | Password login |
| POST | `/api/auth/demo` | One-click demo session |
| GET | `/api/auth/me` | Current profile |
| POST | `/api/auth/logout` | Revoke all outstanding tokens for the account |
| GET | `/api/movies` | Search, genre/year/rating filters, sort, pagination |
| GET | `/api/movies/genres` | All genres |
| GET | `/api/movies/{id}` | Movie detail with your rating/watched state |
| GET | `/api/movies/{id}/similar` | Content-similar titles |
| GET | `/api/movies/trending` | Popular titles |
| GET | `/api/movies/top-rated` | Bayesian top-rated titles |
| POST | `/api/movies/{id}/rate` | Create/update a 1–5 star rating |
| DELETE | `/api/movies/{id}/rate` | Remove your rating |
| POST | `/api/movies/{id}/watch` | Mark watched |
| DELETE | `/api/movies/{id}/watch` | Remove from watch history |
| GET | `/api/users/me/ratings` | Your ratings |
| GET | `/api/users/me/history` | Your watch history |
| PATCH | `/api/users/me` | Update display name |
| GET | `/api/users/preferences` | Favorite genres |
| PUT | `/api/users/preferences` | Replace favorite genres |
| GET | `/api/recommendations` | Personalized recommendations (`limit`, `include_watched`) |
| GET | `/api/dashboard` | Everything the home screen needs in one payload |

Example:

```bash
curl -X POST http://127.0.0.1:8000/api/auth/demo
# copy access_token, then:
curl -H "Authorization: Bearer <token>" "http://127.0.0.1:8000/api/recommendations?limit=6"
```

## Data model

`users` — profile, PBKDF2 password hash, avatar color, active flag, token version.
`genres` / `movie_genres` — many-to-many genre catalogue.
`movies` — metadata, JSON-encoded cast/keywords, poster/backdrop/trailer URLs, scores.
`user_preferences` — chosen favorite genres.
`ratings` — unique `(user_id, movie_id)`, constrained to 1–5.
`watch_history` — unique `(user_id, movie_id)` with a timestamp.
`recommendations` — latest generated snapshot per user for audit/debugging.

## Security

The backend ships with defensive defaults; see **[SECURITY.md](SECURITY.md)** for the
full threat model and production checklist. Key controls:

- Random per-installation signing key in `backend/.secret_key` (never committed), with
  signed, expiring, revocable bearer tokens.
- PBKDF2-HMAC-SHA256 with 600,000 iterations, strong password rules and
  timing-safe login failures.
- Per-IP rate limits, progressive login lockouts, 64 KiB request-body limits and
  escaped search patterns.
- Strict per-user authorization, deactivated synthetic viewers and foreign-key
  enforcement.
- Trusted-host validation, explicit CORS, CSP and hardening headers, `no-store` API
  caching, generic errors and no echoed secrets.

For a public deployment, set `ALLOWED_HOSTS` and a strong `SECRET_KEY`, run behind
HTTPS with `HTTPS_ONLY=true`, and set `ALLOW_DEMO_LOGIN=false` or a strong
`DEMO_PASSWORD`. Disable docs too if they are not needed.

## Configuration

Copy `backend/.env.example` to `backend/.env` to override defaults:

| Variable | Default | Notes |
| --- | --- | --- |
| `DATABASE_URL` | `sqlite:///backend/movie_reco.db` | Any SQLAlchemy URL |
| `SECRET_KEY` | auto-generated | At least 32 chars when set; stored in `backend/.secret_key` otherwise |
| `TOKEN_EXPIRE_DAYS` | `7` | Bearer-token lifetime (1–30 days) |
| `CORS_ORIGINS` | local Vite origins | Explicit comma-separated origins; wildcards rejected |
| `ALLOWED_HOSTS` | `127.0.0.1,localhost,testserver` | **Set your domain before deploying** |
| `HTTPS_ONLY` | `false` | Redirect HTTP to HTTPS when behind TLS |
| `TRUST_PROXY_HEADERS` | `false` | Only enable behind a trusted proxy |
| `ALLOW_DEMO_LOGIN` | `true` | Disable for production |
| `ALLOW_REGISTRATION` | `true` | Disable to make registration invite-only |
| `ENABLE_DOCS` | `true` | Set `false` to hide `/docs` and `/openapi.json` |
| `AUTH_RATE_LIMIT_PER_MINUTE` | `20` | Login / register / demo per IP |
| `ML_RATE_LIMIT_PER_MINUTE` | `120` | Recommendations / dashboard per IP |
| `API_RATE_LIMIT_PER_MINUTE` | `300` | All other API routes per IP |
| `MAX_REQUEST_BYTES` | `65536` | Maximum request body size |
| `DEMO_EMAIL` / `DEMO_PASSWORD` | `demo@cinematch.app` / `demo1234` | Demo identity; password changes apply next restart and revoke demo tokens |

The frontend uses `/api` by default. Set `VITE_API_URL` (for example
`http://127.0.0.1:8000/api`) if you host the frontend separately instead of using the
Vite proxy. If you do, add that origin to `CORS_ORIGINS` and to the CSP
`connect-src` directive in `backend/app/security.py`.

## Posters

Posters are bundled under `backend/static/posters`, so the UI does not need network
access at runtime. The UI shows a generated gradient poster if an image is missing or
fails to load. To refresh artwork from Wikipedia at development time:

```powershell
python backend/scripts/fetch_posters.py
```

The script caches existing files and retries rate limits patiently. It is optional.

## Troubleshooting

- **`ModuleNotFoundError` when starting the backend** — activate the virtual
  environment, or use `.\.venv\Scripts\python.exe -m uvicorn ...`.
- **`pip` tries to build pandas from source** — use Python 3.11–3.14 with a current
  `pip`; the requirements file is intentionally range-based so compatible wheels are
  selected. Upgrade pip first: `python -m pip install --upgrade pip`.
- **Port 8000 already in use** — stop the other process or run
  `python -m uvicorn backend.app.main:app --port 8001` and update the Vite proxy.
- **Frontend loads but API calls fail** — make sure the backend is running on port
  8000; Vite proxies `/api` and `/static` there.
- **Blank posters** — the app falls back to generated artwork automatically. The
  bundled 75 poster files are normally enough for the full demo.
- **Demo login unavailable** — the database was created without seed data. Delete
  `backend/movie_reco.db` and restart the server, or run
  `python -m backend.app.seed`.
