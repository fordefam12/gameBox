/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from "vite";
import { handleRawgRequest } from "./api/rawg.ts";

/** Serves /api/rawg/* in development with the same code Vercel runs in production. */
function rawgDevProxy(apiKey: string | undefined): Plugin {
  return {
    name: "gamebox-rawg-dev-proxy",
    configureServer(server) {
      server.middlewares.use("/api/rawg", async (req, res) => {
        const url = new URL(req.originalUrl ?? req.url ?? "/", "http://localhost");
        const response = await handleRawgRequest(
          new Request(url, { method: req.method ?? "GET" }),
          apiKey,
        );
        res.statusCode = response.status;
        response.headers.forEach((value, name) => res.setHeader(name, value));
        res.end(await response.text());
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load every variable (not only VITE_*) for the server side; none of it is exposed to the client.
  const env = loadEnv(mode, process.cwd(), "");
  return {
    // GitHub Pages serves the site from https://fordefam12.github.io/gameBox/
    base: env.GITHUB_PAGES === "true" ? "/gameBox/" : "/",
    plugins: [rawgDevProxy(env.RAWG_API_KEY)],
    server: {
      proxy: {
        // Start the Python recommender with `npm run dev:recommender`.
        "/api/recommend": `http://127.0.0.1:${env.RECOMMENDER_PORT ?? "5001"}`,
      },
    },
    test: {
      environment: "jsdom",
      include: ["tests/**/*.test.ts"],
    },
  };
});
