import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { MAX_GENRES, MAX_GENRE_LENGTH, parseGenres } from "./profile";

describe("genres musicaux", () => {
  it("découpe, nettoie et retire les doublons (casse ignorée)", () => {
    assert.deepEqual(parseGenres("rock, jazz ,  Rock,, ,metal"), ["rock", "jazz", "metal"]);
    assert.deepEqual(parseGenres(""), []);
  });

  it("borne le nombre et la longueur", () => {
    const many = Array.from({ length: 30 }, (_, i) => `g${i}`).join(",");
    assert.equal(parseGenres(many).length, MAX_GENRES);
    assert.equal(parseGenres("x".repeat(100))[0].length, MAX_GENRE_LENGTH);
  });
});
