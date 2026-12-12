import { describe, expect, it, vi } from "vitest";
import { buildUpstreamUrl, corsHeaders, handleRawgRequest } from "../api/rawg.ts";

const KEY = "test-key";

describe("buildUpstreamUrl", () => {
  it("forwards allowed paths and params, adding the key server-side", () => {
    const url = buildUpstreamUrl("http://x/api/rawg/games/borderlands-2?search=a&evil=1", KEY);
    expect(url?.pathname).toBe("/api/games/borderlands-2");
    expect(url?.searchParams.get("key")).toBe(KEY);
    expect(url?.searchParams.get("search")).toBe("a");
    expect(url?.searchParams.has("evil")).toBe(false);
  });

  it("reads the path from the Vercel rewrite query param", () => {
    const url = buildUpstreamUrl("http://x/api/rawg?path=games/1/game-series&page_size=5", KEY);
    expect(url?.pathname).toBe("/api/games/1/game-series");
    expect(url?.searchParams.has("path")).toBe(false);
  });

  it("caps page_size and ignores a client-supplied key", () => {
    const url = buildUpstreamUrl("http://x/api/rawg/games?page_size=500&key=stolen", KEY);
    expect(url?.searchParams.get("page_size")).toBe("40");
    expect(url?.searchParams.getAll("key")).toEqual([KEY]);
  });

  it.each(["users/current", "games/../users", "games/a/b/c", "platforms", ""])(
    "rejects %j",
    (path) => expect(buildUpstreamUrl(`http://x/api/rawg?path=${path}`, KEY)).toBeNull(),
  );
});

describe("handleRawgRequest", () => {
  it("returns 500 when the key is not configured", async () => {
    const res = await handleRawgRequest(new Request("http://x/api/rawg/games"), undefined);
    expect(res.status).toBe(500);
  });

  it("rejects non-GET methods", async () => {
    const res = await handleRawgRequest(new Request("http://x/api/rawg/games", { method: "POST" }), KEY);
    expect(res.status).toBe(405);
  });

  it("passes upstream responses through with CDN caching on success", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"results":[]}', { status: 200 }));
    const res = await handleRawgRequest(new Request("http://x/api/rawg/games"), KEY, fetchImpl);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("s-maxage");
    expect(await res.text()).toBe('{"results":[]}');
  });

  it("does not cache upstream errors", async () => {
    const fetchImpl = vi.fn(async () => new Response('{"detail":"Not found."}', { status: 404 }));
    const res = await handleRawgRequest(new Request("http://x/api/rawg/games/nope"), KEY, fetchImpl);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

describe("corsHeaders", () => {
  it("allows the GitHub Pages site by default", () => {
    expect(corsHeaders("https://fordefam12.github.io", undefined)).toEqual({
      "access-control-allow-origin": "https://fordefam12.github.io",
      vary: "Origin",
    });
  });
  it("refuses other origins and same-origin requests", () => {
    expect(corsHeaders("https://evil.example", undefined)).toEqual({});
    expect(corsHeaders(null, undefined)).toEqual({});
  });
  it("honours ALLOWED_ORIGINS", () => {
    expect(corsHeaders("http://localhost:4173", "https://a.dev, http://localhost:4173")).toHaveProperty(
      "access-control-allow-origin",
      "http://localhost:4173",
    );
  });
});
