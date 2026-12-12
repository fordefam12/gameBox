/**
 * Serverless proxy for the RAWG API.
 *
 * The browser calls /api/rawg/<path>?<query>; this function adds the secret
 * RAWG_API_KEY on the server, so the key never reaches the client bundle.
 * Only a small allowlist of read-only endpoints and query params is forwarded.
 *
 * Runs as a Vercel Node function (Web `Request`/`Response` signature) and,
 * in development, as Vite middleware (see vite.config.ts).
 */

const RAWG_BASE = "https://api.rawg.io/api";
const SLUG = "[a-z0-9-]+";

const ALLOWED_PATHS: RegExp[] = [
  /^games$/,
  /^genres$/,
  new RegExp(`^games/${SLUG}$`),
  new RegExp(`^games/${SLUG}/(game-series|screenshots|movies)$`),
];

const ALLOWED_PARAMS = new Set([
  "search",
  "search_precise",
  "page",
  "page_size",
  "genres",
  "tags",
  "ordering",
  "exclude_additions",
  "parent_platforms",
  "platforms",
  "dates",
  "metacritic",
]);

const MAX_PAGE_SIZE = 40;

const DEFAULT_ALLOWED_ORIGINS = "https://fordefam12.github.io";

/** CORS headers so the GitHub Pages site can call this API from another domain. */
export function corsHeaders(origin: string | null, allowed = process.env.ALLOWED_ORIGINS): Record<string, string> {
  const origins = (allowed ?? DEFAULT_ALLOWED_ORIGINS).split(",").map((o) => o.trim());
  if (!origin || !origins.includes(origin)) return {};
  return { "access-control-allow-origin": origin, vary: "Origin" };
}

function json(body: unknown, status: number, cache = "no-store"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": cache },
  });
}

function withCors(response: Response, origin: string | null): Response {
  for (const [name, value] of Object.entries(corsHeaders(origin))) response.headers.set(name, value);
  return response;
}

/** Builds the upstream RAWG URL, or returns null if the request is not allowed. */
export function buildUpstreamUrl(requestUrl: string, apiKey: string): URL | null {
  const incoming = new URL(requestUrl);
  const rawPath =
    incoming.searchParams.get("path") ?? incoming.pathname.replace(/^\/api\/rawg\/?/, "");
  const path = rawPath.replace(/^\/+|\/+$/g, "").toLowerCase();

  if (!ALLOWED_PATHS.some((re) => re.test(path))) return null;

  const upstream = new URL(`${RAWG_BASE}/${path}`);
  for (const [name, value] of incoming.searchParams) {
    if (!ALLOWED_PARAMS.has(name)) continue;
    if (name === "page_size") {
      const size = Math.min(Math.max(Number.parseInt(value, 10) || 1, 1), MAX_PAGE_SIZE);
      upstream.searchParams.set(name, String(size));
    } else {
      upstream.searchParams.set(name, value.slice(0, 200));
    }
  }
  upstream.searchParams.set("key", apiKey);
  return upstream;
}

export async function handleRawgRequest(
  request: Request,
  apiKey: string | undefined,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  if (!apiKey) return json({ error: "RAWG_API_KEY is not configured on the server" }, 500);

  const upstream = buildUpstreamUrl(request.url, apiKey);
  if (!upstream) return json({ error: "Endpoint not allowed" }, 400);

  try {
    const res = await fetchImpl(upstream, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    const body = await res.text();
    return new Response(body, {
      status: res.status,
      headers: {
        "content-type": "application/json",
        // Let the CDN cache successful lookups; game data changes slowly.
        "cache-control": res.ok
          ? "public, s-maxage=3600, stale-while-revalidate=86400"
          : "no-store",
      },
    });
  } catch {
    return json({ error: "RAWG is unavailable, try again shortly" }, 502);
  }
}

export async function GET(request: Request): Promise<Response> {
  const response = await handleRawgRequest(request, process.env.RAWG_API_KEY);
  return withCors(response, request.headers.get("origin"));
}
