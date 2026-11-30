// Gestion de la session côté mobile. Sans dépendance à React Native : testable avec Node.

export const TOKEN_KEY = "authToken";

export interface TokenStorage {
  getItem(key: string): Promise<string | null>;
  removeItem(key: string): Promise<void>;
}

interface LogoutDeps {
  storage: TokenStorage;
  fetchFn: typeof fetch;
  apiBaseUrl: string;
}

// Déconnecte l'utilisateur : révoque la session sur le serveur (tous les appareils),
// puis efface le jeton local. Le jeton local est effacé quoi qu'il arrive (réseau
// coupé, serveur en erreur, jeton déjà expiré) : l'utilisateur doit toujours pouvoir sortir.
// Retourne true si le serveur a confirmé la révocation.
export async function logout({
  storage,
  fetchFn,
  apiBaseUrl,
}: LogoutDeps): Promise<boolean> {
  let revoked = false;

  try {
    const token = await storage.getItem(TOKEN_KEY);

    if (token) {
      const response = await fetchFn(`${apiBaseUrl}/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      revoked = response.ok;
    }
  } catch {
    // Hors ligne ou serveur injoignable : on déconnecte quand même localement.
  } finally {
    await storage.removeItem(TOKEN_KEY);
  }

  return revoked;
}
