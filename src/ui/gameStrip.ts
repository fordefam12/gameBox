import { resizeImage } from "../api/rawg.ts";
import { h, year } from "../lib/dom.ts";

export interface StripGame {
  slug: string;
  name: string;
  background_image: string | null;
  rating: number;
  released: string | null;
  shared?: string[];
}

/** Renders a horizontally scrolling row of game cards that link to each game. */
export function renderStrip(container: HTMLElement, games: StripGame[], emptyText: string) {
  if (games.length === 0) {
    container.replaceChildren(h("p", { class: "empty" }, emptyText));
    return;
  }
  container.replaceChildren(
    h(
      "ul",
      { class: "strip", role: "list" },
      ...games.map((game) =>
        h(
          "li",
          {},
          h(
            "a",
            { class: "card", href: `#/game/${encodeURIComponent(game.slug)}` },
            game.background_image
              ? h("img", {
                  src: resizeImage(game.background_image),
                  alt: "",
                  loading: "lazy",
                  width: 300,
                  height: 200,
                })
              : h("div", { class: "card-placeholder", "aria-hidden": "true" }),
            h("span", { class: "card-title" }, game.name),
            h(
              "span",
              { class: "card-meta" },
              `${year(game.released)} · ★ ${game.rating ? game.rating.toFixed(1) : "–"}`,
            ),
            game.shared?.length ? h("span", { class: "card-why" }, game.shared.join(" · ")) : null,
          ),
        ),
      ),
    ),
  );
}

export function renderStripLoading(container: HTMLElement, count = 4) {
  container.replaceChildren(
    h(
      "ul",
      { class: "strip", "aria-hidden": "true" },
      ...Array.from({ length: count }, () => h("li", {}, h("div", { class: "card skeleton" }))),
    ),
  );
}
