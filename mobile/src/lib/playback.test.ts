import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { hasPreview, neighbour, nextPlayable, playbackState, progressRatio, seekTarget } from "./playback";
import { PlaylistItem } from "../types";

function item(id: string, preview: string | null = "https://x/a.mp3"): PlaylistItem {
  return {
    id,
    position: 1,
    votes: [],
    track: {
      id: `t-${id}`, title: id, artist: "A", album: null, duration: 30,
      provider: "DEEZER", providerId: id, url: "u", coverImageUrl: null, previewUrl: preview,
    },
  };
}

describe("file d'attente", () => {
  const q = [item("a"), item("b", null), item("c"), item("d")];

  it("détecte la présence d'un extrait", () => {
    assert.equal(hasPreview(q[0]), true);
    assert.equal(hasPreview(q[1]), false);
    assert.equal(hasPreview({ ...q[0], track: { ...q[0].track, previewUrl: undefined } }), false);
  });

  it("donne le voisin dans l'ordre exact du back-end", () => {
    assert.equal(neighbour(q, "c", 2, 1)?.id, "d");
    assert.equal(neighbour(q, "c", 2, -1)?.id, "b");
    assert.equal(neighbour(q, "a", 0, -1), null);
    assert.equal(neighbour(q, "d", 3, 1), null);
  });

  it("le suivant automatique saute les morceaux sans extrait", () => {
    assert.equal(nextPlayable(q, "a", 0)?.id, "c");
    assert.equal(nextPlayable(q, "c", 2)?.id, "d");
    assert.equal(nextPlayable(q, "d", 3), null);
  });

  it("suit le nouvel ordre quand les votes reclassent la file", () => {
    const reranked = [q[2], q[0], q[3], q[1]]; // c, a, d, b
    assert.equal(nextPlayable(reranked, "c", 0)?.id, "a");
    assert.equal(nextPlayable(reranked, "a", 1)?.id, "d");
  });

  it("le morceau retiré de la file : la ligne qui a pris sa place est la suivante", () => {
    const withoutC = [q[0], q[1], q[3]]; // a, b, d ; « c » jouait en position 2
    assert.equal(neighbour(withoutC, "c", 2, 1)?.id, "d");
    assert.equal(neighbour(withoutC, "c", 2, -1)?.id, "b");
    assert.equal(nextPlayable(withoutC, "c", 2)?.id, "d");
  });
});

describe("état de lecture", () => {
  const base = { hasCurrent: true, hasSource: true, error: false, loaded: true, buffering: false, playing: false };

  it("couvre chaque état", () => {
    assert.equal(playbackState({ ...base, hasCurrent: false }), "idle");
    assert.equal(playbackState({ ...base, hasSource: false }), "unavailable");
    assert.equal(playbackState({ ...base, error: true }), "error");
    assert.equal(playbackState({ ...base, playing: true }), "playing");
    assert.equal(playbackState({ ...base, loaded: false }), "loading");
    assert.equal(playbackState({ ...base, buffering: true }), "loading");
    assert.equal(playbackState(base), "paused");
  });

  it("une source absente prime sur le reste (pas de faux « loading »)", () => {
    assert.equal(playbackState({ ...base, hasSource: false, loaded: false }), "unavailable");
  });
});

describe("progression", () => {
  it("reste entre 0 et 1 et vaut 0 sans durée connue", () => {
    assert.equal(progressRatio(15, 30), 0.5);
    assert.equal(progressRatio(40, 30), 1);
    assert.equal(progressRatio(-3, 30), 0);
    assert.equal(progressRatio(5, 0), 0);
    assert.equal(progressRatio(5, NaN), 0);
  });

  it("convertit un appui sur la règle en secondes bornées", () => {
    assert.equal(seekTarget(0.5, 30), 15);
    assert.equal(seekTarget(1.4, 30), 30);
    assert.equal(seekTarget(-1, 30), 0);
    assert.equal(seekTarget(0.5, 0), 0);
  });
});
