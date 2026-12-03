// Client HTTP minimal vers le back-end. Sans dépendance à React Native : testable avec Node.
// Tout vient de l'extérieur (fetch, jeton, adresse), ce qui évite tout état global caché.

export class ApiError extends Error {
  status: number; // 0 = serveur injoignable

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export interface HttpOptions {
  baseUrl: string | (() => string); // une fonction permet de changer d'adresse en cours d'exécution
  fetchFn: typeof fetch;
  getToken: () => string | null;
  // Appelé quand le serveur refuse un jeton qu'on lui a envoyé (expiré, révoqué).
  onUnauthorized?: () => void;
}

export type Http = ReturnType<typeof createHttp>;

export function createHttp({ baseUrl, fetchFn, getToken, onUnauthorized }: HttpOptions) {
  const base = () => (typeof baseUrl === "function" ? baseUrl() : baseUrl);

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = getToken();
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    let response: Response;
    try {
      response = await fetchFn(`${base()}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "Serveur injoignable.");
    }

    // Réponse vide ou non JSON (ex. erreur d'un proxy) : on ne plante pas.
    const data = await response.json().catch(() => null);

    if (!response.ok) {
      // Un 401 avec un jeton envoyé = session expirée. Sans jeton (login raté), c'est une
      // simple erreur d'identifiants : on ne déconnecte personne.
      if (response.status === 401 && token) onUnauthorized?.();
      throw new ApiError(response.status, data?.error ?? `Erreur ${response.status}`);
    }

    return data as T;
  }

  return {
    get: <T>(path: string) => request<T>("GET", path),
    post: <T>(path: string, body?: unknown) => request<T>("POST", path, body ?? {}),
    put: <T>(path: string, body: unknown) => request<T>("PUT", path, body),
    patch: <T>(path: string, body: unknown) => request<T>("PATCH", path, body),
    del: <T>(path: string) => request<T>("DELETE", path),
  };
}
