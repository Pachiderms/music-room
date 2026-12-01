import test from "node:test";
import assert from "node:assert/strict";

import { loadOptional } from "./optionalModule";

test("retourne le module quand il se charge", () => {
  const mod = { a: 1 };
  assert.equal(loadOptional(() => mod), mod);
});

test("retourne null quand le module natif est absent", () => {
  assert.equal(
    loadOptional(() => {
      throw new Error("Failed to get NitroModules");
    }),
    null,
  );
});

test("ne masque pas une valeur falsy légitime absente : null seulement sur erreur", () => {
  assert.equal(loadOptional(() => 0), 0);
});
