import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { logout, TOKEN_KEY, TokenStorage } from "./session";

function fakeStorage(initial: string | null) {
  const data = new Map<string, string>();
  if (initial) data.set(TOKEN_KEY, initial);
  const storage: TokenStorage = {
    getItem: async (k) => data.get(k) ?? null,
    removeItem: async (k) => void data.delete(k),
  };
  return { storage, data };
}

function fakeFetch(respond: () => Promise<Response>) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fetchFn = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    return respond();
  }) as unknown as typeof fetch;
  return { fetchFn, calls };
}

const base = "http://api.test/api";

describe("logout (mobile)", () => {
  it("appelle POST /auth/logout avec le jeton, puis l'efface", async () => {
    const { storage, data } = fakeStorage("jeton-123");
    const { fetchFn, calls } = fakeFetch(async () => new Response("{}", { status: 200 }));

    const revoked = await logout({ storage, fetchFn, apiBaseUrl: base });

    assert.equal(revoked, true);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `${base}/auth/logout`);
    assert.equal(calls[0].init?.method, "POST");
    assert.deepEqual(calls[0].init?.headers, { Authorization: "Bearer jeton-123" });
    assert.equal(data.has(TOKEN_KEY), false);
  });

  it("efface le jeton même si le réseau est coupé", async () => {
    const { storage, data } = fakeStorage("jeton-123");
    const { fetchFn } = fakeFetch(async () => {
      throw new TypeError("Network request failed");
    });

    const revoked = await logout({ storage, fetchFn, apiBaseUrl: base });

    assert.equal(revoked, false);
    assert.equal(data.has(TOKEN_KEY), false);
  });

  it("efface le jeton si le serveur répond 401 (jeton déjà expiré ou révoqué)", async () => {
    const { storage, data } = fakeStorage("jeton-123");
    const { fetchFn } = fakeFetch(async () => new Response("{}", { status: 401 }));

    assert.equal(await logout({ storage, fetchFn, apiBaseUrl: base }), false);
    assert.equal(data.has(TOKEN_KEY), false);
  });

  it("efface le jeton si le serveur répond 500", async () => {
    const { storage, data } = fakeStorage("jeton-123");
    const { fetchFn } = fakeFetch(async () => new Response("{}", { status: 500 }));

    assert.equal(await logout({ storage, fetchFn, apiBaseUrl: base }), false);
    assert.equal(data.has(TOKEN_KEY), false);
  });

  it("sans jeton : aucun appel réseau", async () => {
    const { storage } = fakeStorage(null);
    const { fetchFn, calls } = fakeFetch(async () => new Response("{}"));

    assert.equal(await logout({ storage, fetchFn, apiBaseUrl: base }), false);
    assert.equal(calls.length, 0);
  });

  it("n'envoie le jeton nulle part ailleurs que dans l'en-tête Authorization", async () => {
    const { storage } = fakeStorage("jeton-secret");
    const { fetchFn, calls } = fakeFetch(async () => new Response("{}"));

    await logout({ storage, fetchFn, apiBaseUrl: base });

    assert.ok(!calls[0].url.includes("jeton-secret"));
    assert.equal(calls[0].init?.body, undefined);
  });
});
