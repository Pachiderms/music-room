import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  applyReordered,
  applyTrackAdded,
  applyTrackRemoved,
  applyVoteAdded,
  applyVoteRemoved,
  movedPosition,
  votedItemId,
} from "./roomState";
import { PlaylistItem } from "../types";

function item(id: string, position: number, voters: string[] = []): PlaylistItem {
  return {
    id,
    position,
    track: {
      id: `track-${id}`,
      title: id,
      artist: "A",
      album: null,
      duration: 100,
      provider: "DEEZER",
      providerId: id,
      url: "http://x",
      coverImageUrl: null,
    },
    votes: voters.map((userId) => ({ userId })),
  };
}

describe("événements temps réel d'une playlist", () => {
  it("ajoute un morceau une seule fois (idempotent)", () => {
    const once = applyTrackAdded([item("a", 1)], item("b", 2));
    assert.deepEqual(once.map((i) => i.id), ["a", "b"]);
    assert.equal(applyTrackAdded(once, item("b", 2)), once);
  });

  it("retire un morceau par l'id du morceau", () => {
    const list = applyTrackRemoved([item("a", 1), item("b", 2)], "track-a");
    assert.deepEqual(list.map((i) => i.id), ["b"]);
  });

  it("un vote sur une autre ligne déplace l'ancien vote (un vote par playlist)", () => {
    const list = applyVoteAdded([item("a", 1, ["u1"]), item("b", 2)], "b", "u1");
    assert.equal(list[0].votes.length, 0);
    assert.deepEqual(list[1].votes, [{ userId: "u1" }]);
  });

  it("recevoir deux fois le même vote ne le double pas", () => {
    const once = applyVoteAdded([item("a", 1)], "a", "u1");
    const twice = applyVoteAdded(once, "a", "u1");
    assert.equal(twice[0].votes.length, 1);
  });

  it("retire le vote d'un seul utilisateur", () => {
    const list = applyVoteRemoved([item("a", 1, ["u1", "u2"])], "a", "u1");
    assert.deepEqual(list[0].votes, [{ userId: "u2" }]);
  });

  it("le reclassement du back-end fait foi et est trié par position", () => {
    const list = applyReordered([item("b", 2), item("a", 1)]);
    assert.deepEqual(list.map((i) => i.id), ["a", "b"]);
  });

  it("retrouve la ligne votée par l'utilisateur", () => {
    const list = [item("a", 1, ["u2"]), item("b", 2, ["u1"])];
    assert.equal(votedItemId(list, "u1"), "b");
    assert.equal(votedItemId(list, "u3"), null);
  });

  it("ne modifie jamais la liste d'origine", () => {
    const original = [item("a", 1, ["u1"])];
    applyVoteRemoved(original, "a", "u1");
    assert.equal(original[0].votes.length, 1);
  });
});

describe("déplacement manuel d'un morceau", () => {
  const list = [item("a", 1), item("b", 2), item("c", 3)];

  it("vise la position du voisin", () => {
    assert.equal(movedPosition(list, "b", -1), 1);
    assert.equal(movedPosition(list, "b", 1), 3);
  });

  it("refuse de sortir de la liste ou de déplacer un inconnu", () => {
    assert.equal(movedPosition(list, "a", -1), null);
    assert.equal(movedPosition(list, "c", 1), null);
    assert.equal(movedPosition(list, "zzz", 1), null);
  });
});
