import "./styles/main.css";
import { ApiError, fetchRecommendations, rawg, resolveGame, toSlug, type Resolved } from "./api/rawg.ts";
import { byId } from "./lib/dom.ts";
import { currentTheme, initialTheme, setTheme } from "./state/theme.ts";
import { createWishlist } from "./state/wishlist.ts";
import type { GameDetail } from "./types.ts";
import { renderCharts } from "./ui/charts.ts";
import { mountDescriptionToggle, renderGameDetail, updateSaveButton } from "./ui/gameDetail.ts";
import { renderStrip, renderStripLoading } from "./ui/gameStrip.ts";
import { icon } from "./ui/icons.ts";
import { mountSearch } from "./ui/search.ts";
import { toast } from "./ui/toast.ts";
import { mountWishlistPanel } from "./ui/wishlistPanel.ts";

const DEFAULT_GAME = "borderlands";

const wishlist = createWishlist();
let currentGame: GameDetail | null = null;
let loadController: AbortController | undefined;

// ---------------------------------------------------------------- routing --

function slugFromHash(): string {
  const match = /^#\/game\/(.+)$/.exec(location.hash);
  return match?.[1] ? decodeURIComponent(match[1]) : DEFAULT_GAME;
}

function navigate(slug: string) {
  const hash = `#/game/${encodeURIComponent(slug)}`;
  if (location.hash === hash) void loadGame(slug);
  else location.hash = hash;
}

// -------------------------------------------------------------- game load --

async function loadGame(ref: string) {
  loadController?.abort();
  const controller = new AbortController();
  loadController = controller;
  const { signal } = controller;

  const main = byId("game");
  main.setAttribute("aria-busy", "true");

  let resolved: Resolved | null;
  try {
    resolved = await resolveGame(ref, signal);
  } catch (error) {
    if (signal.aborted) return;
    main.setAttribute("aria-busy", "false");
    if (!currentGame) {
      // Nothing to fall back to: say so on the page instead of leaving "Loading…".
      byId("game-title").textContent = "Game data is unavailable";
      byId("game-description").textContent =
        "GameBox couldn't reach its game data service. Please try again in a few minutes.";
      byId("game-description").classList.remove("clamped");
    }
    toast(error instanceof ApiError ? error.message : "Couldn't load that game. Check your connection.", "error");
    console.error("GameBox: game data request failed", error);
    return;
  }
  if (signal.aborted) return;
  main.setAttribute("aria-busy", "false");

  const searchText = ref.replace(/-/g, " ");
  if (!resolved) {
    toast(`No game found for “${searchText}”. Try another title.`, "error");
    if (!currentGame) navigate(DEFAULT_GAME);
    else history.replaceState(null, "", `#/game/${encodeURIComponent(currentGame.slug)}`);
    return;
  }
  const { game, confident } = resolved;
  if (!confident) toast(`No exact match for “${searchText}”. Showing the closest result.`);

  // Show the canonical slug in the address bar (e.g. after a free-text search).
  if (game.slug !== ref) history.replaceState(null, "", `#/game/${encodeURIComponent(game.slug)}`);

  currentGame = game;
  renderGameDetail(game, wishlist);
  window.scrollTo({ top: 0, behavior: "smooth" });
  void loadRelated(game, signal);
}

async function loadRelated(game: GameDetail, signal: AbortSignal) {
  const genreList = byId("genre-games");
  const seriesList = byId("series-games");
  const recList = byId("recommended-games");
  const firstGenre = game.genres[0]?.name;
  byId("genre-heading").textContent = firstGenre ? `Popular in ${firstGenre}` : "Popular games";
  [genreList, seriesList, recList].forEach((el) => renderStripLoading(el));

  const genreTask = rawg
    .byGenres(game.genres.map((g) => g.id), signal)
    .then(({ results }) => {
      if (signal.aborted) return;
      const peers = results.filter((g) => g.id !== game.id);
      renderCharts(game, peers);
      renderStrip(genreList, peers, "No genre matches found.");
    });

  const seriesTask = rawg.series(game.id, signal).then(({ results }) => {
    if (!signal.aborted) renderStrip(seriesList, results, "This game isn't part of a series on RAWG.");
  });

  const recTask = fetchRecommendations(game.slug, signal).then((recs) => {
    if (!signal.aborted) renderStrip(recList, recs, "No recommendations for this one yet.");
  });

  const results = await Promise.allSettled([genreTask, seriesTask, recTask]);
  if (signal.aborted) return;
  const [genre, series, recs] = results;
  if (genre.status === "rejected") renderStrip(genreList, [], "Couldn't load genre games.");
  if (series.status === "rejected") renderStrip(seriesList, [], "Couldn't load the series.");
  if (recs.status === "rejected") {
    renderStrip(recList, [], "The recommendation service is unavailable right now.");
  }
}

// ------------------------------------------------------------------ setup --

function mountThemeToggle() {
  const button = byId<HTMLButtonElement>("theme-toggle");
  const sync = () => {
    const dark = currentTheme() === "dark";
    button.replaceChildren(icon(dark ? "sun" : "moon"));
    button.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    button.title = button.getAttribute("aria-label") ?? "";
  };
  button.addEventListener("click", () => {
    setTheme(currentTheme() === "dark" ? "light" : "dark");
    sync();
  });
  sync();
}

function mountSaveButton() {
  byId("save-button").addEventListener("click", () => {
    if (!currentGame) return;
    const { slug, name, background_image } = currentGame;
    const wasSaved = wishlist.has(slug);
    wishlist.toggle({ slug, name, image: background_image });
    toast(wasSaved ? `Removed ${name} from your wishlist.` : `Saved ${name} to your wishlist.`);
  });
  wishlist.subscribe(() => currentGame && updateSaveButton(currentGame, wishlist));
}

setTheme(initialTheme(), false);
byId("search-icon").replaceChildren(icon("search"));
byId("wishlist-toggle-icon").replaceChildren(icon("list"));
byId("wishlist-close").replaceChildren(icon("close"));
mountThemeToggle();
mountWishlistPanel(wishlist);
mountSaveButton();
mountDescriptionToggle();
mountSearch({
  onPick: (slug) => navigate(slug),
  onSubmit: (text) => navigate(toSlug(text) || text),
});

window.addEventListener("hashchange", () => void loadGame(slugFromHash()));
void loadGame(slugFromHash());
