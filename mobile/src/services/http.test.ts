import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { ApiError, createHttp } from "./http";
import { createApi } from "./endpoints";

interface Call {
  url: string;
  init: RequestInit;
}

function fakeFetch(status: number, body: unknown, calls: Call[] = []): typeof fetch {
  return (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
  }) as unknown as typeof fetch;
}

describe("client HTTP", () => {
  it("envoie le jeton Bearer et le corps JSON", async () => {
    const calls: Call[] = [];
    const http = createHttp({
      baseUrl: "http://x/api",
      fetchFn: fakeFetch(200, { ok: 1 }, calls),
      getToken: () => "abc",
    });
    await http.post("/playlists", { title: "T" });
    assert.equal(calls[0].url, "http://x/api/playlists");
    const headers = calls[0].init.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer abc");
    assert.equal(headers["Content-Type"], "application/json");
    assert.equal(calls[0].init.body, JSON.stringify({ title: "T" }));
  });

  it("n'envoie pas d'en-tête Authorization sans jeton", async () => {
    const calls: Call[] = [];
    const http = createHttp({
      baseUrl: "",
      fetchFn: fakeFetch(200, {}, calls),
      getToken: () => null,
    });
    await http.get("/x");
    assert.equal((calls[0].init.headers as Record<string, string>).Authorization, undefined);
  });

  it("transforme une erreur serveur en ApiError avec le message du back-end", async () => {
    const http = createHttp({
      baseUrl: "",
      fetchFn: fakeFetch(403, { error: "Accès interdit." }),
      getToken: () => "t",
    });
    await assert.rejects(http.get("/x"), (e: ApiError) => e.status === 403 && e.message === "Accès interdit.");
  });

  it("signale une session expirée sur 401 AVEC jeton", async () => {
    let expired = 0;
    const http = createHttp({
      baseUrl: "",
      fetchFn: fakeFetch(401, { error: "Jeton invalide" }),
      getToken: () => "old",
      onUnauthorized: () => expired++,
    });
    await assert.rejects(http.get("/x"));
    assert.equal(expired, 1);
  });

  it("ne déconnecte pas sur 401 SANS jeton (mauvais mot de passe)", async () => {
    let expired = 0;
    const http = createHttp({
      baseUrl: "",
      fetchFn: fakeFetch(401, { error: "Identifiants invalides" }),
      getToken: () => null,
      onUnauthorized: () => expired++,
    });
    await assert.rejects(http.post("/auth/login", {}), (e: ApiError) => e.status === 401);
    assert.equal(expired, 0);
  });

  it("répond par une ApiError de statut 0 quand le serveur est injoignable", async () => {
    const http = createHttp({
      baseUrl: "",
      fetchFn: (async () => {
        throw new TypeError("Network request failed");
      }) as unknown as typeof fetch,
      getToken: () => null,
    });
    await assert.rejects(http.get("/x"), (e: ApiError) => e.status === 0);
  });

  it("supporte une réponse non JSON", async () => {
    const http = createHttp({
      baseUrl: "",
      fetchFn: (async () =>
        ({ ok: false, status: 502, json: async () => { throw new Error("html"); } }) as unknown as Response) as unknown as typeof fetch,
      getToken: () => null,
    });
    await assert.rejects(http.get("/x"), (e: ApiError) => e.status === 502 && e.message === "Erreur 502");
  });
});

describe("routes de l'API", () => {
  async function urlAndMethod(call: (api: ReturnType<typeof createApi>) => Promise<unknown>) {
    const calls: Call[] = [];
    const api = createApi(createHttp({ baseUrl: "/api", fetchFn: fakeFetch(200, {}, calls), getToken: () => "t" }));
    await call(api);
    return `${calls[0].init.method} ${calls[0].url}`;
  }

  it("retirer un morceau utilise l'id du morceau, pas celui de la ligne", async () => {
    assert.equal(await urlAndMethod((a) => a.playlists.removeTrack("P", "T")), "DELETE /api/playlists/P/tracks/T");
  });

  it("voter bascule via POST sur la ligne", async () => {
    assert.equal(await urlAndMethod((a) => a.playlists.vote("P", "I")), "POST /api/playlists/P/items/I/vote");
  });

  it("la recherche encode la requête", async () => {
    assert.equal(await urlAndMethod((a) => a.tracks.search("a&b c")), "GET /api/tracks/search?q=a%26b%20c");
  });

  it("mes playlists passent par /users/playlists", async () => {
    assert.equal(await urlAndMethod((a) => a.playlists.mine()), "GET /api/users/playlists");
  });
});

describe("adresse du back-end modifiable", () => {
  it("relit l'adresse à chaque requête quand elle est fournie par une fonction", async () => {
    const calls: Call[] = [];
    let base = "http://a/api";
    const http = createHttp({ baseUrl: () => base, fetchFn: fakeFetch(200, {}, calls), getToken: () => null });
    await http.get("/x");
    base = "http://b/api";
    await http.get("/x");
    assert.deepEqual(calls.map((c) => c.url), ["http://a/api/x", "http://b/api/x"]);
  });
});
