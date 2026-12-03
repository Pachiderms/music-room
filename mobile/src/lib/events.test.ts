import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { eventFormError, EventForm, parseLocalDateTime } from "./events";

const now = new Date(2026, 11, 3, 12, 0);
const valid: EventForm = {
  license: "GEO_TIME",
  startsAt: new Date(2026, 11, 24, 20, 0),
  endsAt: new Date(2026, 11, 24, 23, 0),
  latitude: 48.85,
  longitude: 2.35,
  radiusMeters: 200,
};

describe("formulaire d'événement", () => {
  it("accepte un formulaire complet", () => assert.equal(eventFormError(valid, now), null));

  it("ne contrôle rien hors GEO_TIME", () => {
    assert.equal(eventFormError({ ...valid, license: "EVERYONE", startsAt: null }, now), null);
    assert.equal(eventFormError({ ...valid, license: "INVITED", latitude: null }, now), null);
  });

  it("refuse dates manquantes, inversées ou passées", () => {
    assert.ok(eventFormError({ ...valid, startsAt: null }, now));
    assert.ok(eventFormError({ ...valid, endsAt: valid.startsAt }, now));
    assert.ok(eventFormError({ ...valid, endsAt: new Date(2026, 11, 3, 11, 0), startsAt: new Date(2026, 11, 3, 10, 0) }, now));
  });

  it("exige un lieu et un rayon dans les bornes", () => {
    assert.ok(eventFormError({ ...valid, latitude: null }, now));
    assert.ok(eventFormError({ ...valid, radiusMeters: 9 }, now));
    assert.ok(eventFormError({ ...valid, radiusMeters: 50_001 }, now));
    assert.equal(eventFormError({ ...valid, radiusMeters: 10 }, now), null);
    assert.equal(eventFormError({ ...valid, radiusMeters: 50_000 }, now), null);
    assert.ok(eventFormError({ ...valid, radiusMeters: 12.5 }, now));
  });
});

describe("date saisie à la main", () => {
  it("lit AAAA-MM-JJ HH:MM", () => {
    const d = parseLocalDateTime(" 2026-12-24 20:30 ");
    assert.equal(d?.getHours(), 20);
    assert.equal(d?.getMinutes(), 30);
  });

  it("refuse les formats et dates impossibles", () => {
    for (const bad of ["", "24/12/2026 20:30", "2026-13-01 10:00", "2026-02-30 10:00", "2026-12-24 25:00", "2026-12-24"]) {
      assert.equal(parseLocalDateTime(bad), null, bad);
    }
  });
});
