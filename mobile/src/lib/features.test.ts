import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { FEATURE_NAMES, parseFeatures } from "./features";

describe("drapeaux de fonctions", () => {
  it("tout est éteint par défaut", () => {
    for (const raw of [undefined, "", "  ", ",,"]) {
      const f = parseFeatures(raw);
      assert.ok(FEATURE_NAMES.every((n) => f[n] === false), String(raw));
    }
  });

  it("allume seulement les noms listés, espaces tolérés", () => {
    const f = parseFeatures("reorder, discovery");
    assert.equal(f.reorder, true);
    assert.equal(f.discovery, true);
    assert.equal(f.profile, false);
  });

  it("ignore les noms inconnus", () => {
    const f = parseFeatures("nimporte,reorder");
    assert.equal(f.reorder, true);
    assert.equal(Object.keys(f).length, FEATURE_NAMES.length);
  });
});
