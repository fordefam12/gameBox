import { toSlug } from "../api/rawg.ts";

export interface WishlistItem {
  slug: string;
  name: string;
  image: string | null;
}

const STORAGE_KEY = "wishlist"; // same key as GameBox v1, so saved games carry over

type Listener = (items: readonly WishlistItem[]) => void;

/** Accepts the v1 formats (plain strings, or { title, slug }) as well as the current one. */
export function normalize(raw: unknown): WishlistItem | null {
  if (typeof raw === "string") {
    const name = raw.trim();
    return name ? { slug: toSlug(name), name, image: null } : null;
  }
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    const name = String(record.name ?? record.title ?? "").trim();
    if (!name) return null;
    const slug = typeof record.slug === "string" && record.slug ? record.slug : toSlug(name);
    const image = typeof record.image === "string" ? record.image : null;
    return { slug, name, image };
  }
  return null;
}

export function createWishlist(storage: Storage = localStorage) {
  const listeners = new Set<Listener>();
  let items = load();

  function load(): WishlistItem[] {
    try {
      const parsed: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
      if (!Array.isArray(parsed)) return [];
      const seen = new Set<string>();
      return parsed
        .map(normalize)
        .filter((item): item is WishlistItem => item !== null)
        .filter((item) => !seen.has(item.slug) && Boolean(seen.add(item.slug)));
    } catch {
      return [];
    }
  }

  function commit(next: WishlistItem[]) {
    items = next;
    storage.setItem(STORAGE_KEY, JSON.stringify(items));
    listeners.forEach((listener) => listener(items));
  }

  return {
    all: (): readonly WishlistItem[] => items,
    has: (slug: string) => items.some((item) => item.slug === slug),
    add(item: WishlistItem) {
      if (!items.some((existing) => existing.slug === item.slug)) commit([item, ...items]);
    },
    remove(slug: string) {
      commit(items.filter((item) => item.slug !== slug));
    },
    toggle(item: WishlistItem) {
      if (items.some((existing) => existing.slug === item.slug)) this.remove(item.slug);
      else this.add(item);
    },
    subscribe(listener: Listener) {
      listeners.add(listener);
      listener(items);
      return () => listeners.delete(listener);
    },
  };
}

export type Wishlist = ReturnType<typeof createWishlist>;
