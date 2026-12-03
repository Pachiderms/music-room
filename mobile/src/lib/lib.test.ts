import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { catalogCode, formatDate, formatDuration, formatTotalMinutes, pad2 } from "./format";
import { mixHex, tintFromId, withAlpha } from "./tint";
import { canEdit, canManageMembers, canVote, canView } from "./permissions";
import { userIdFromToken } from "./jwt";

describe("format", () => {
  it("formate les durées en mm:ss", () => {
    assert.equal(formatDuration(221), "03:41");
    assert.equal(formatDuration(0), "00:00");
    assert.equal(formatDuration(-5), "00:00");
    assert.equal(formatDuration(3599), "59:59");
  });

  it("additionne les minutes", () => {
    assert.equal(formatTotalMinutes([1800, 1620]), "57 MIN");
    assert.equal(formatTotalMinutes([]), "0 MIN");
    assert.equal(formatTotalMinutes([100]), "2 MIN"); // 1 min 40 s : arrondi au plus proche
  });

  it("numérote sur deux chiffres", () => assert.equal(pad2(3), "03"));

  it("le code de catalogue est stable et à trois chiffres", () => {
    assert.equal(catalogCode("MX", "abc"), catalogCode("MX", "abc"));
    assert.match(catalogCode("MX", "abc"), /^MX-\d{3}$/);
  });

  it("formate une date ISO", () => {
    assert.equal(formatDate("2026-11-30T10:00:00Z"), "30.11.2026");
    assert.equal(formatDate("nope"), "");
  });
});

describe("teinte", () => {
  it("est stable et hexadécimale", () => {
    assert.equal(tintFromId("p1"), tintFromId("p1"));
    assert.match(tintFromId("p1"), /^#[0-9a-f]{6}$/);
  });

  it("mélange deux couleurs", () => {
    assert.equal(mixHex("#000000", "#ffffff", 0), "#000000");
    assert.equal(mixHex("#000000", "#ffffff", 1), "#ffffff");
    assert.equal(mixHex("#000000", "#ffffff", 0.5), "#808080");
  });

  it("applique une transparence", () => {
    assert.equal(withAlpha("#ff0000", 0.5), "rgba(255,0,0,0.5)");
  });
});

describe("permissions (miroir du back-end)", () => {
  it("un votant ne modifie pas, mais vote et voit", () => {
    assert.equal(canEdit("VOTER", false), false);
    assert.equal(canVote("VOTER", false), true);
    assert.equal(canView("VOTER", false), true);
  });

  it("un visiteur d'une playlist privée n'a aucun droit", () => {
    assert.equal(canView(null, false), false);
    assert.equal(canEdit(null, false), false);
    assert.equal(canVote(null, false), false);
  });

  it("un visiteur d'une playlist publique peut tout sauf gérer les membres", () => {
    assert.equal(canEdit(null, true), true);
    assert.equal(canVote(null, true), true);
    assert.equal(canManageMembers(null), false);
  });

  it("seul le propriétaire gère les membres", () => {
    assert.equal(canManageMembers("OWNER"), true);
    assert.equal(canManageMembers("COLLABORATOR"), false);
  });
});

describe("jwt", () => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");

  it("lit l'identifiant utilisateur", () => {
    assert.equal(userIdFromToken(`h.${b64({ userId: "u-1", v: 0 })}.s`), "u-1");
  });

  it("renvoie null pour un jeton illisible", () => {
    assert.equal(userIdFromToken("n'importe quoi"), null);
    assert.equal(userIdFromToken(`h.${b64({ autre: 1 })}.s`), null);
  });
});

import { largeCover } from "./cover";

describe("cover", () => {
  it("demande la grande version d'une pochette Deezer", () => {
    assert.equal(
      largeCover("https://cdn-images.dzcdn.net/images/cover/abc/250x250-000000-80-0-0.jpg"),
      "https://cdn-images.dzcdn.net/images/cover/abc/1000x1000-000000-80-0-0.jpg",
    );
  });

  it("garde une adresse inconnue telle quelle, et gère l'absence de pochette", () => {
    assert.equal(largeCover("https://exemple.org/a.jpg"), "https://exemple.org/a.jpg");
    assert.equal(largeCover(null), null);
  });
});
