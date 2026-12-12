import { resizeImage } from "../api/rawg.ts";
import { byId, formatDate, h } from "../lib/dom.ts";
import type { Wishlist } from "../state/wishlist.ts";
import type { GameDetail } from "../types.ts";
import { icon } from "./icons.ts";

export function renderGameDetail(game: GameDetail, wishlist: Wishlist) {
  document.title = `${game.name} · GameBox`;

  const backdrop = byId("backdrop");
  const backdropUrl = game.background_image_additional ?? game.background_image;
  backdrop.style.backgroundImage = backdropUrl ? `url("${encodeURI(backdropUrl)}")` : "";

  const cover = byId<HTMLImageElement>("game-cover");
  cover.src = resizeImage(game.background_image, 1280);
  cover.alt = `${game.name} cover art`;
  cover.hidden = !game.background_image;

  byId("game-title").textContent = game.name;

  const rating = Math.max(0, Math.min(game.rating || 0, 5));
  const stars = byId("game-stars");
  stars.style.setProperty("--pct", `${(rating / 5) * 100}%`);
  stars.setAttribute("aria-label", `Rated ${rating.toFixed(1)} out of 5`);
  byId("game-rating").textContent = rating
    ? `${rating.toFixed(1)} · ${game.ratings_count.toLocaleString()} ratings`
    : "Not rated yet";

  const facts = [
    ["Released", formatDate(game.released)],
    ["ESRB", game.esrb_rating?.name ?? "Not rated"],
    ["Metacritic", game.metacritic ? String(game.metacritic) : "—"],
    ["Genres", game.genres.map((g) => g.name).join(", ") || "—"],
  ] as const;
  byId("game-facts").replaceChildren(
    ...facts.flatMap(([term, value]) => [h("dt", {}, term), h("dd", {}, value)]),
  );

  const platforms = (game.parent_platforms ?? []).map((p) => p.platform.name);
  byId("game-platforms").replaceChildren(
    ...(platforms.length ? platforms : ["Unknown"]).map((name) => h("li", { class: "chip" }, name)),
  );

  const description = byId("game-description");
  description.textContent = game.description_raw || "No description available.";
  description.classList.add("clamped");
  const more = byId<HTMLButtonElement>("game-description-toggle");
  more.textContent = "Read more";
  more.setAttribute("aria-expanded", "false");
  requestAnimationFrame(() => {
    more.hidden = description.scrollHeight <= description.clientHeight + 2;
  });

  updateSaveButton(game, wishlist);
}

export function updateSaveButton(game: GameDetail, wishlist: Wishlist) {
  const button = byId<HTMLButtonElement>("save-button");
  const saved = wishlist.has(game.slug);
  button.setAttribute("aria-pressed", String(saved));
  button.replaceChildren(icon("heart", saved), saved ? "Saved to wishlist" : "Save to wishlist");
}

export function mountDescriptionToggle() {
  const description = byId("game-description");
  const toggle = byId<HTMLButtonElement>("game-description-toggle");
  toggle.addEventListener("click", () => {
    const expanded = description.classList.toggle("clamped") === false;
    toggle.textContent = expanded ? "Show less" : "Read more";
    toggle.setAttribute("aria-expanded", String(expanded));
  });
}
