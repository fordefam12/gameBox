import { resizeImage, rawg } from "../api/rawg.ts";
import { byId, debounce, h, year } from "../lib/dom.ts";
import type { GameSummary } from "../types.ts";

interface SearchOptions {
  /** Called with a game slug when a suggestion is picked. */
  onPick: (slug: string) => void;
  /** Called with free text when the form is submitted without a highlighted suggestion. */
  onSubmit: (text: string) => void;
}

/** Accessible combobox (WAI-ARIA pattern) with live RAWG suggestions. */
export function mountSearch({ onPick, onSubmit }: SearchOptions) {
  const form = byId<HTMLFormElement>("search-form");
  const input = byId<HTMLInputElement>("search-input");
  const listbox = byId<HTMLUListElement>("search-suggestions");

  let suggestions: GameSummary[] = [];
  let active = -1;
  let controller: AbortController | undefined;

  function close() {
    listbox.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    active = -1;
  }

  function highlight(index: number) {
    active = index;
    [...listbox.children].forEach((option, i) => option.setAttribute("aria-selected", String(i === index)));
    if (index >= 0) input.setAttribute("aria-activedescendant", `suggestion-${index}`);
    else input.removeAttribute("aria-activedescendant");
  }

  function pick(game: GameSummary) {
    input.value = game.name;
    close();
    input.blur();
    onPick(game.slug);
  }

  function render() {
    listbox.replaceChildren(
      ...suggestions.map((game, i) =>
        h(
          "li",
          {
            id: `suggestion-${i}`,
            role: "option",
            "aria-selected": "false",
            class: "suggestion",
            on: {
              // mousedown keeps focus in the input so the list does not close first
              mousedown: (event) => {
                event.preventDefault();
                pick(game);
              },
            },
          },
          h("img", { src: resizeImage(game.background_image, 200), alt: "", loading: "lazy" }),
          h("span", { class: "suggestion-name" }, game.name),
          h("span", { class: "suggestion-year" }, year(game.released)),
        ),
      ),
    );
    const open = suggestions.length > 0 && document.activeElement === input;
    listbox.hidden = !open;
    input.setAttribute("aria-expanded", String(open));
    active = -1;
  }

  const lookup = debounce(async (query: string) => {
    controller?.abort();
    if (query.length < 2) {
      suggestions = [];
      render();
      return;
    }
    controller = new AbortController();
    try {
      const { results } = await rawg.search(query, 6, controller.signal);
      if (input.value.trim() === query) {
        suggestions = results;
        render();
      }
    } catch (error) {
      if ((error as Error).name !== "AbortError") console.warn("Suggestions failed", error);
    }
  }, 250);

  input.addEventListener("input", () => lookup(input.value.trim()));
  input.addEventListener("focus", () => suggestions.length && render());
  input.addEventListener("blur", close);
  input.addEventListener("keydown", (event) => {
    if (listbox.hidden) {
      if (event.key === "ArrowDown" && suggestions.length) render();
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      highlight((active + 1) % suggestions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      highlight(active <= 0 ? suggestions.length - 1 : active - 1);
    } else if (event.key === "Escape") {
      close();
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const chosen = suggestions[active];
    if (active >= 0 && chosen) {
      pick(chosen);
      return;
    }
    const text = input.value.trim();
    if (!text) return;
    close();
    input.blur();
    onSubmit(text);
  });

  // "/" focuses search, like many modern sites.
  document.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement;
    if (event.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) {
      event.preventDefault();
      input.focus();
    }
  });
}
