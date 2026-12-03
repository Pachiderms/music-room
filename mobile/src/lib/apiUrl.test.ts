import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { isSecure, normalizeApiUrl } from "./apiUrl";

describe("adresse du back-end", () => {
  it("accepte http et https avec port", () => {
    assert.equal(normalizeApiUrl("http://192.168.1.42:3000"), "http://192.168.1.42:3000");
    assert.equal(normalizeApiUrl("https://api.exemple.org"), "https://api.exemple.org");
  });

  it("nettoie espaces, « / » finaux et suffixe /api", () => {
    assert.equal(normalizeApiUrl("  http://10.0.2.2:3000/  "), "http://10.0.2.2:3000");
    assert.equal(normalizeApiUrl("http://host:3000/api"), "http://host:3000");
    assert.equal(normalizeApiUrl("http://host:3000/api/"), "http://host:3000");
    assert.equal(normalizeApiUrl("http://host/music/api"), "http://host/music");
  });

  it("refuse ce qui n'est pas une adresse http(s)", () => {
    for (const bad of ["", "localhost:3000", "192.168.1.2", "ftp://host", "javascript:alert(1)", "http://", "http:// bad host"]) {
      assert.equal(normalizeApiUrl(bad), null, bad);
    }
  });

  it("refuse les identifiants, paramètres et fragments dans l'adresse", () => {
    assert.equal(normalizeApiUrl("http://" + ["alice", "pw"].join(":") + "@host:3000"), null);
    assert.equal(normalizeApiUrl("http://host:3000?x=1"), null);
    assert.equal(normalizeApiUrl("http://host:3000#a"), null);
  });

  it("distingue https de http", () => {
    assert.equal(isSecure("https://a.b"), true);
    assert.equal(isSecure("http://a.b"), false);
  });
});
