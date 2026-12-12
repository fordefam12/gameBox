import type { GameDetail, GameSummary, Paged, Recommendation } from "../types.ts";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Where the API functions live. Empty means same origin (local dev, or a Vercel-hosted site).
 * The GitHub Pages build sets VITE_API_BASE to the Vercel deployment, e.g. https://gamebox.vercel.app
 */
const API_BASE = (import.meta.env.VITE_API_BASE ?? "").replace(/\/+$/, "");

const cache = new Map<string, Promise<unknown>>();

/** GET JSON from our own API routes. Successful responses are memoized for the session. */
async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const cached = cache.get(url);
  if (cached) return cached as Promise<T>;

  const request = fetch(url, { signal }).then(async (res) => {
    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      throw new ApiError(body.error ?? `Request failed (${res.status})`, res.status);
    }
    return (await res.json()) as T;
  });
  cache.set(url, request);
  request.catch(() => cache.delete(url));
  return request;
}

function rawgUrl(path: string, params: Record<string, string | number> = {}): string {
  const query = new URLSearchParams(
    Object.entries(params).map(([name, value]) => [name, String(value)]),
  );
  const qs = query.toString();
  return `${API_BASE}/api/rawg/${path}${qs ? `?${qs}` : ""}`;
}

export const rawg = {
  game: (slugOrId: string | number, signal?: AbortSignal) =>
    getJson<GameDetail>(rawgUrl(`games/${encodeURIComponent(String(slugOrId))}`), signal),

  search: (query: string, pageSize = 6, signal?: AbortSignal) =>
    getJson<Paged<GameSummary>>(
      rawgUrl("games", { search: query, page_size: pageSize, search_precise: "true" }),
      signal,
    ),

  byGenres: (genreIds: number[], signal?: AbortSignal) =>
    getJson<Paged<GameSummary>>(
      rawgUrl("games", { genres: genreIds.join(","), page_size: 12, ordering: "-added" }),
      signal,
    ),

  series: (gameId: number, signal?: AbortSignal) =>
    getJson<Paged<GameSummary>>(rawgUrl(`games/${gameId}/game-series`, { page_size: 12 }), signal),
};

export async function fetchRecommendations(
  slug: string,
  signal?: AbortSignal,
): Promise<Recommendation[]> {
  const data = await getJson<{ recommendations: Recommendation[] }>(
    `${API_BASE}/api/recommend?game=${encodeURIComponent(slug)}&limit=8`,
    signal,
  );
  return data.recommendations;
}

export interface Resolved {
  game: GameDetail;
  /** False when RAWG's fuzzy search returned a weak match for the text. */
  confident: boolean;
}

const STOP_WORDS = new Set(["the", "a", "an", "of", "and"]);
const words = (text: string) =>
  toSlug(text).split("-").filter((word) => word && !STOP_WORDS.has(word));

/** True when most of the query's words appear (as prefixes) in the game's name. */
export function isConfidentMatch(query: string, name: string): boolean {
  const queryWords = words(query);
  const nameWords = words(name);
  if (queryWords.length === 0) return false;
  const hits = queryWords.filter((q) => nameWords.some((n) => n.startsWith(q) || q.startsWith(n)));
  return hits.length / queryWords.length >= 0.6;
}

/**
 * Finds a game from free text or a slug: tries it as a RAWG slug first,
 * then falls back to the best search match. Returns null when nothing matches.
 */
export async function resolveGame(input: string, signal?: AbortSignal): Promise<Resolved | null> {
  const slug = toSlug(input);
  if (slug) {
    try {
      return { game: await rawg.game(slug, signal), confident: true };
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 404)) throw error;
    }
  }
  const query = input.replace(/-/g, " ").trim();
  if (!query) return null;
  const { results } = await rawg.search(query, 1, signal);
  const best = results[0];
  if (!best) return null;
  return { game: await rawg.game(best.slug, signal), confident: isConfidentMatch(query, best.name) };
}

export function toSlug(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Asks RAWG's image CDN for a resized copy instead of the full-size original.
 * (RAWG's /crop/ endpoint only serves 600x400; /resize/<width>/-/ accepts any width.)
 */
export function resizeImage(url: string | null | undefined, width = 640): string {
  if (!url) return "";
  return url.replace(/\/media\/(games|screenshots)\//, `/media/resize/${width}/-/$1/`);
}
