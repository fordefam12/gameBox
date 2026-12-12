import { describe, expect, it } from "vitest";
import { resizeImage, isConfidentMatch, toSlug } from "../src/api/rawg.ts";

describe("isConfidentMatch", () => {
  it.each([
    ["the witcher wild hunt", "The Witcher 3: Wild Hunt"],
    ["borderland 2", "Borderlands 2"],
    ["portal", "Portal 2"],
  ])("accepts %j → %j", (query, name) => expect(isConfidentMatch(query, name)).toBe(true));

  it.each([
    ["qqqqzzzz nothing here xx", "There is nothing here."],
    ["zelda", "FIFA 20"],
    ["", "Anything"],
  ])("rejects %j → %j", (query, name) => expect(isConfidentMatch(query, name)).toBe(false));
});

describe("helpers", () => {
  it("slugifies titles like RAWG", () => {
    expect(toSlug("Tom Clancy's The Division 2!")).toBe("tom-clancys-the-division-2");
  });
  it("requests resized images from RAWG's CDN", () => {
    expect(resizeImage("https://media.rawg.io/media/games/abc.jpg", 640)).toBe(
      "https://media.rawg.io/media/resize/640/-/games/abc.jpg",
    );
    expect(resizeImage(null)).toBe("");
  });
});
