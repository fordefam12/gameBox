import { resizeImage } from "../api/rawg.ts";
import { byId, h } from "../lib/dom.ts";
import type { Wishlist } from "../state/wishlist.ts";
import { icon } from "./icons.ts";

export function mountWishlistPanel(wishlist: Wishlist) {
  const list = byId<HTMLUListElement>("wishlist-items");
  const count = byId("wishlist-count");
  const badge = byId("wishlist-badge");
  const panel = byId("wishlist-panel");
  const toggle = byId<HTMLButtonElement>("wishlist-toggle");
  const close = byId<HTMLButtonElement>("wishlist-close");

  const setOpen = (open: boolean) => {
    panel.classList.toggle("open", open);
    toggle.setAttribute("aria-expanded", String(open));
    if (open) close.focus();
  };
  toggle.addEventListener("click", () => setOpen(!panel.classList.contains("open")));
  close.addEventListener("click", () => {
    setOpen(false);
    toggle.focus();
  });
  panel.addEventListener("keydown", (event) => event.key === "Escape" && setOpen(false));
  list.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest("a")) setOpen(false);
  });

  wishlist.subscribe((items) => {
    count.textContent = String(items.length);
    badge.textContent = String(items.length);
    badge.hidden = items.length === 0;

    if (items.length === 0) {
      list.replaceChildren(
        h("li", { class: "empty" }, "No saved games yet. Hit “Save to wishlist” on any game."),
      );
      return;
    }
    list.replaceChildren(
      ...items.map((item) =>
        h(
          "li",
          { class: "wish" },
          h(
            "a",
            { href: `#/game/${encodeURIComponent(item.slug)}`, class: "wish-link" },
            item.image
              ? h("img", { src: resizeImage(item.image, 200), alt: "", loading: "lazy" })
              : h("span", { class: "wish-thumb", "aria-hidden": "true" }),
            h("span", {}, item.name),
          ),
          h(
            "button",
            {
              class: "icon-button",
              type: "button",
              "aria-label": `Remove ${item.name} from wishlist`,
              title: "Remove",
              on: { click: () => wishlist.remove(item.slug) },
            },
            icon("close"),
          ),
        ),
      ),
    );
  });
}
