import { beforeEach, describe, expect, it } from "vitest";
import { createWishlist, normalize } from "../src/state/wishlist.ts";

describe("normalize (v1 migration)", () => {
  it("accepts v1 plain strings", () => {
    expect(normalize("Borderlands 2")).toEqual({ slug: "borderlands-2", name: "Borderlands 2", image: null });
  });
  it("accepts v1 { title, slug } objects", () => {
    expect(normalize({ title: "Portal 2", slug: "portal-2" })).toEqual({ slug: "portal-2", name: "Portal 2", image: null });
  });
  it("drops junk", () => {
    expect(normalize(null)).toBeNull();
    expect(normalize("   ")).toBeNull();
    expect(normalize({})).toBeNull();
  });
});

describe("createWishlist", () => {
  beforeEach(() => localStorage.clear());

  it("loads, de-duplicates and migrates v1 data", () => {
    localStorage.setItem("wishlist", JSON.stringify(["Halo", { title: "Halo", slug: "halo" }, { title: "Doom", slug: "doom" }]));
    expect(createWishlist().all().map((i) => i.slug)).toEqual(["halo", "doom"]);
  });

  it("survives corrupt storage", () => {
    localStorage.setItem("wishlist", "{not json");
    expect(createWishlist().all()).toEqual([]);
  });

  it("adds, toggles, removes and notifies subscribers", () => {
    const wishlist = createWishlist();
    const seen: number[] = [];
    wishlist.subscribe((items) => seen.push(items.length));
    const item = { slug: "doom", name: "Doom", image: null };
    wishlist.add(item);
    wishlist.add(item); // duplicate ignored
    expect(wishlist.has("doom")).toBe(true);
    wishlist.toggle(item);
    expect(wishlist.has("doom")).toBe(false);
    expect(seen).toEqual([0, 1, 0]);
    expect(JSON.parse(localStorage.getItem("wishlist")!)).toEqual([]);
  });
});
