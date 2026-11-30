import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  clientHeaders,
  sanitizeHeaderValue,
  withClientHeaders,
  HEADER_APP_VERSION,
  HEADER_DEVICE,
  HEADER_PLATFORM,
} from "./client";

const info = { platform: "android", device: "Pixel 8", appVersion: "1.2.3" };

describe("en-têtes d'identification du client", () => {
  it("expose plateforme, appareil et version", () => {
    assert.deepEqual(clientHeaders(info), {
      [HEADER_PLATFORM]: "android",
      [HEADER_DEVICE]: "Pixel 8",
      [HEADER_APP_VERSION]: "1.2.3",
    });
  });

  it("retire les retours à la ligne et caractères spéciaux (injection d'en-tête)", () => {
    assert.equal(sanitizeHeaderValue("Pixel\r\nX-Evil: 1"), "PixelX-Evil: 1");
    assert.equal(sanitizeHeaderValue("<script>"), "script");
  });

  it("borne la longueur à 64 caractères", () => {
    assert.equal(sanitizeHeaderValue("a".repeat(500)).length, 64);
  });

  it("valeur vide ou absente : 'unknown'", () => {
    assert.equal(sanitizeHeaderValue(""), "unknown");
    assert.equal(sanitizeHeaderValue(null), "unknown");
    assert.equal(sanitizeHeaderValue(undefined), "unknown");
  });

  it("conserve les en-têtes existants (Authorization, Content-Type)", () => {
    const init = withClientHeaders(
      { method: "POST", headers: { Authorization: "Bearer t", "Content-Type": "application/json" } },
      info,
    );
    const h = init.headers as Record<string, string>;
    assert.equal(init.method, "POST");
    assert.equal(h.Authorization, "Bearer t");
    assert.equal(h["Content-Type"], "application/json");
    assert.equal(h[HEADER_PLATFORM], "android");
  });

  it("fonctionne sans init", () => {
    const h = withClientHeaders(undefined, info).headers as Record<string, string>;
    assert.equal(h[HEADER_APP_VERSION], "1.2.3");
  });

  it("accepte des en-têtes de type Headers", () => {
    const init = withClientHeaders({ headers: new Headers({ Authorization: "Bearer t" }) }, info);
    const h = init.headers as Record<string, string>;
    assert.equal(h.authorization, "Bearer t");
    assert.equal(h[HEADER_DEVICE], "Pixel 8");
  });

  it("le client ne peut pas imposer ses en-têtes d'identité plus tard que l'appelant : l'appelant garde la priorité", () => {
    const h = withClientHeaders({ headers: { [HEADER_PLATFORM]: "custom" } }, info).headers as Record<string, string>;
    assert.equal(h[HEADER_PLATFORM], "custom");
  });
});
