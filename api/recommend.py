"""GameBox recommendation service.

Content-based recommendations from live RAWG data: the requested game and a
pool of candidate games (sharing its genres or top tags) are turned into
TF-IDF vectors over their genres and tags, then ranked by cosine similarity,
lightly boosted by user rating.

Standard library only, so it deploys as a small Vercel Python function.

    GET /api/recommend?game=<slug-or-id>&limit=6

Local development:  python3 api/recommend.py   (serves on 127.0.0.1:5001)
"""

from __future__ import annotations

import json
import math
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

RAWG_BASE = "https://api.rawg.io/api"
SLUG_RE = re.compile(r"^[a-z0-9-]{1,120}$")
CACHE_TTL_SECONDS = 3600
GENRE_WEIGHT = 2.0  # genres say more about a game than individual tags
TAG_WEIGHT = 1.0
MAX_TAGS_PER_GAME = 15
POOL_PAGE_SIZE = 40
DEFAULT_ALLOWED_ORIGINS = "https://fordefam12.github.io"

_cache: dict[str, tuple[float, object]] = {}


class NotFound(Exception):
    pass


# --------------------------------------------------------------------------- #
# Scoring (pure functions, unit tested)
# --------------------------------------------------------------------------- #

def features(game: dict) -> Counter:
    """Weighted bag of genre and English tag features for a RAWG game."""
    bag: Counter = Counter()
    for genre in game.get("genres") or []:
        bag[f"g:{genre['slug']}"] += GENRE_WEIGHT
    english_tags = [t for t in game.get("tags") or [] if t.get("language", "eng") == "eng"]
    for tag in english_tags[:MAX_TAGS_PER_GAME]:
        bag[f"t:{tag['slug']}"] += TAG_WEIGHT
    return bag


def tfidf_vectors(bags: list[Counter]) -> list[dict[str, float]]:
    """TF-IDF with smoothed IDF (same formula as scikit-learn's default)."""
    n_docs = len(bags)
    doc_freq: Counter = Counter()
    for bag in bags:
        doc_freq.update(bag.keys())
    idf = {term: math.log((1 + n_docs) / (1 + df)) + 1 for term, df in doc_freq.items()}
    return [{term: weight * idf[term] for term, weight in bag.items()} for bag in bags]


def cosine(a: dict[str, float], b: dict[str, float]) -> float:
    if not a or not b:
        return 0.0
    dot = sum(value * b.get(term, 0.0) for term, value in a.items())
    norm = math.sqrt(sum(v * v for v in a.values())) * math.sqrt(sum(v * v for v in b.values()))
    return dot / norm if norm else 0.0


def _label(game: dict) -> dict[str, str]:
    names = {f"g:{g['slug']}": g["name"] for g in game.get("genres") or []}
    names.update({f"t:{t['slug']}": t["name"] for t in game.get("tags") or []})
    return names


def rank(target: dict, candidates: list[dict], limit: int = 6) -> list[dict]:
    """Rank candidate games by similarity to the target game."""
    seen = {target.get("id")}
    pool = []
    for game in candidates:
        if game.get("id") in seen:
            continue
        seen.add(game.get("id"))
        pool.append(game)
    if not pool:
        return []

    vectors = tfidf_vectors([features(target)] + [features(g) for g in pool])
    target_vec, candidate_vecs = vectors[0], vectors[1:]

    scored = []
    for game, vec in zip(pool, candidate_vecs):
        similarity = cosine(target_vec, vec)
        if similarity <= 0:
            continue
        rating = float(game.get("rating") or 0)
        score = similarity * (0.8 + 0.2 * min(rating, 5.0) / 5.0)
        shared = sorted(set(target_vec) & set(vec), key=lambda t: -target_vec[t] * vec[t])
        labels = _label(game)
        scored.append((score, game, [labels[t] for t in shared[:3] if t in labels]))

    scored.sort(key=lambda item: item[0], reverse=True)
    return [
        {
            "id": game.get("id"),
            "slug": game.get("slug"),
            "name": game.get("name"),
            "background_image": game.get("background_image"),
            "rating": game.get("rating") or 0,
            "released": game.get("released"),
            "score": round(score, 4),
            "shared": shared,
        }
        for score, game, shared in scored[:limit]
    ]


# --------------------------------------------------------------------------- #
# RAWG access
# --------------------------------------------------------------------------- #

def _rawg(path: str, params: dict | None = None) -> dict:
    api_key = os.environ.get("RAWG_API_KEY")
    if not api_key:
        raise RuntimeError("RAWG_API_KEY is not configured on the server")
    query = urllib.parse.urlencode({**(params or {}), "key": api_key})
    url = f"{RAWG_BASE}/{path}?{query}"

    cached = _cache.get(url)
    if cached and cached[0] > time.time():
        return cached[1]  # type: ignore[return-value]

    request = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "GameBox"})
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            data = json.load(response)
    except urllib.error.HTTPError as error:
        if error.code == 404:
            raise NotFound(path) from error
        raise
    _cache[url] = (time.time() + CACHE_TTL_SECONDS, data)
    return data


def recommend(game_ref: str, limit: int = 6) -> dict:
    target = _rawg(f"games/{game_ref}")
    genre_ids = ",".join(str(g["id"]) for g in (target.get("genres") or [])[:3])
    tag_slugs = ",".join(
        t["slug"] for t in (target.get("tags") or []) if t.get("language", "eng") == "eng"
    )
    candidates: list[dict] = []
    common = {"page_size": POOL_PAGE_SIZE, "ordering": "-added", "exclude_additions": "true"}
    if genre_ids:
        candidates += _rawg("games", {**common, "genres": genre_ids}).get("results", [])
    if tag_slugs:
        top_tags = ",".join(tag_slugs.split(",")[:4])
        candidates += _rawg("games", {**common, "tags": top_tags}).get("results", [])

    return {
        "game": {"id": target.get("id"), "slug": target.get("slug"), "name": target.get("name")},
        "recommendations": rank(target, candidates, limit),
    }


# --------------------------------------------------------------------------- #
# HTTP handler (Vercel looks for a class named `handler`)
# --------------------------------------------------------------------------- #

class handler(BaseHTTPRequestHandler):  # noqa: N801 - name required by Vercel
    def _send(self, status: int, body: dict, cache: str = "no-store") -> None:
        payload = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", cache)
        origin = self.headers.get("Origin")
        allowed = os.environ.get("ALLOWED_ORIGINS", DEFAULT_ALLOWED_ORIGINS).split(",")
        if origin and origin in [o.strip() for o in allowed]:
            # Lets the GitHub Pages site call this API from another domain.
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self) -> None:  # noqa: N802
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path.rstrip("/") not in ("/api/recommend", ""):
            self._send(404, {"error": "Not found"})
            return

        query = urllib.parse.parse_qs(parsed.query)
        game_ref = (query.get("game") or [""])[0].strip().lower()
        if not SLUG_RE.match(game_ref):
            self._send(400, {"error": "Pass ?game=<rawg slug or id>"})
            return
        try:
            limit = min(max(int((query.get("limit") or ["6"])[0]), 1), 12)
        except ValueError:
            limit = 6

        try:
            result = recommend(game_ref, limit)
        except NotFound:
            self._send(404, {"error": f"No game found for '{game_ref}'"})
        except RuntimeError as error:
            self._send(500, {"error": str(error)})
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
            self._send(502, {"error": "RAWG is unavailable, try again shortly"})
        else:
            self._send(200, result, "public, s-maxage=3600, stale-while-revalidate=86400")

    def log_message(self, format: str, *args) -> None:  # noqa: A002 - quiet default logging
        if os.environ.get("RECOMMENDER_VERBOSE"):
            super().log_message(format, *args)


def _load_dotenv(path: str = ".env") -> None:
    """Minimal .env loader for local development (no dependencies)."""
    if not os.path.exists(path):
        return
    with open(path, encoding="utf-8") as env_file:
        for line in env_file:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                name, value = line.split("=", 1)
                os.environ.setdefault(name.strip(), value.strip().strip("'\""))


if __name__ == "__main__":
    _load_dotenv()
    port = int(os.environ.get("RECOMMENDER_PORT", "5001"))
    server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    print(f"GameBox recommender running on http://127.0.0.1:{port}/api/recommend?game=borderlands")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
