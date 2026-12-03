import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { checkBackend } from "./backendCheck";

const reply = (status: number, body: unknown, jsonFails = false) =>
  (async () => ({ status, json: async () => { if (jsonFails) throw new Error("html"); return body; } })) as unknown as typeof fetch;

describe("vérification du back-end", () => {
  it("reconnaît le 404 JSON du back-end Music Room", async () => {
    assert.deepEqual(await checkBackend("http://x", reply(404, { error: "Route introuvable." })), { ok: true });
  });

  it("refuse une page web, un 200 ou un 404 sans JSON", async () => {
    assert.equal((await checkBackend("http://x", reply(200, {}))).ok, false);
    assert.equal((await checkBackend("http://x", reply(404, null, true))).ok, false);
    assert.equal((await checkBackend("http://x", reply(404, { message: "nope" }))).ok, false);
  });

  it("refuse un autre statut même avec un JSON { error } (ex. 500 d'un autre serveur)", async () => {
    assert.equal((await checkBackend("http://x", reply(500, { error: "boom" }))).ok, false);
    assert.equal((await checkBackend("http://x", reply(200, { error: "x" }))).ok, false);
  });

  it("signale un serveur injoignable", async () => {
    const down = (async () => { throw new TypeError("Network request failed"); }) as unknown as typeof fetch;
    const result = await checkBackend("http://x", down);
    assert.equal(result.ok, false);
  });

  it("appelle l'adresse saisie suivie de /api/ping", async () => {
    let called = "";
    const spy = (async (u: string) => { called = u; return { status: 404, json: async () => ({ error: "x" }) }; }) as unknown as typeof fetch;
    await checkBackend("http://h:3000", spy);
    assert.equal(called, "http://h:3000/api/ping");
  });
});
