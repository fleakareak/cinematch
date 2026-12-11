"""Download poster artwork for the bundled demo catalogue from Wikipedia.

The app works without this script (the UI generates a stylish gradient poster
when an image is missing), but real artwork makes the demo look much better.
Wikipedia's API is used only at development/seed time; no runtime API key is
required.

Usage:  python backend/scripts/fetch_posters.py
"""
from __future__ import annotations

import html
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "app" / "data" / "movies.json"
POSTERS = ROOT / "static" / "posters"
API = "https://en.wikipedia.org/w/api.php"
HEADERS = {
    "User-Agent": "CineMatchDemo/1.0 (local educational project; contact: demo@cinematch.app)",
    "Accept": "application/json",
    "Accept-Language": "en-US,en;q=0.9",
}


def fetch(url: str, timeout: int = 45) -> bytes:
    """Fetch bytes with patient retries for Wikipedia's rate limiter."""
    last_error: Exception | None = None
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=timeout) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            last_error = exc
            if exc.code == 429:
                wait = 8 + attempt * 12
                print(f"    rate limited, waiting {wait}s...")
                time.sleep(wait)
                continue
            raise
        except (urllib.error.URLError, TimeoutError) as exc:
            last_error = exc
            time.sleep(3 + attempt * 3)
    raise last_error  # type: ignore[misc]


def get_json(params: dict) -> dict:
    url = API + "?" + urllib.parse.urlencode(params)
    return json.loads(fetch(url).decode("utf-8"))


def find_poster_url(wiki_title: str) -> str | None:
    data = get_json(
        {
            "action": "parse",
            "page": wiki_title,
            "prop": "text",
            "format": "json",
            "redirects": "1",
        }
    )
    if "parse" not in data:
        return None
    page_html = data["parse"]["text"]["*"]
    # The first image of a film article is its infobox poster on Wikipedia.
    match = re.search(r'<img[^>]+src="([^"]+)"', page_html)
    if not match:
        return None
    src = html.unescape(match.group(1))
    if src.startswith("//"):
        src = "https:" + src
    # Request a reasonably large thumbnail by swapping the width in thumb URLs.
    src = re.sub(r"/(\d+)px-", "/500px-", src)
    return src.split("?")[0]


def download(url: str, slug: str) -> str | None:
    lower = url.lower().split("?")[0]
    extension = next((ext for ext in (".jpg", ".jpeg", ".png", ".webp") if lower.endswith(ext)), ".jpg")
    target = POSTERS / f"{slug}{extension}"
    if target.exists() and target.stat().st_size > 5000:
        return target.name
    content = fetch(url)
    if len(content) < 5000:
        return None
    target.write_bytes(content)
    return target.name


def main() -> None:
    POSTERS.mkdir(parents=True, exist_ok=True)
    movies = json.loads(DATA.read_text(encoding="utf-8"))
    manifest = {}
    for index, movie in enumerate(movies, 1):
        slug = movie["slug"]
        existing = next(
            (p for p in POSTERS.glob(f"{slug}.*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}),
            None,
        )
        if existing and existing.stat().st_size > 5000:
            manifest[slug] = f"/static/posters/{existing.name}"
            print(f"[{index:02d}/{len(movies)}] {movie['title']}: cached")
            continue
        try:
            url = find_poster_url(movie["wiki"])
            if not url:
                print(f"[{index:02d}/{len(movies)}] {movie['title']}: poster not found")
                continue
            filename = download(url, slug)
            if filename:
                manifest[slug] = f"/static/posters/{filename}"
                print(f"[{index:02d}/{len(movies)}] {movie['title']}: {filename}")
        except Exception as exc:
            print(f"[{index:02d}/{len(movies)}] {movie['title']}: ERROR {exc}")
        time.sleep(1.1)

    (ROOT / "app" / "data" / "poster_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8"
    )
    print(f"\nSaved {len(manifest)} posters.")


if __name__ == "__main__":
    main()
