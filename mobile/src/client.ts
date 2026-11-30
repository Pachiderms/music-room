// Identification du client mobile, envoyée au serveur à chaque requête (journal des actions).
// Sans dépendance à React Native : testable avec Node.

export interface ClientInfo {
  platform: string; // ios | android | web
  device: string; // modèle de l'appareil
  appVersion: string; // version de l'application
}

export const HEADER_PLATFORM = "X-Client-Platform";
export const HEADER_DEVICE = "X-Client-Device";
export const HEADER_APP_VERSION = "X-Client-App-Version";

// Un en-tête HTTP ne doit contenir ni retour à la ligne ni caractère exotique, et le
// serveur rejette de toute façon ce qui sort de ce jeu de caractères.
export function sanitizeHeaderValue(value: string | null | undefined): string {
  const cleaned = (value ?? "")
    .replace(/[^A-Za-z0-9 ._+()/,:-]/g, "")
    .trim()
    .slice(0, 64);
  return cleaned || "unknown";
}

export function clientHeaders(info: ClientInfo): Record<string, string> {
  return {
    [HEADER_PLATFORM]: sanitizeHeaderValue(info.platform),
    [HEADER_DEVICE]: sanitizeHeaderValue(info.device),
    [HEADER_APP_VERSION]: sanitizeHeaderValue(info.appVersion),
  };
}

// Ajoute les en-têtes client sans écraser ceux déjà présents (Authorization, Content-Type...).
export function withClientHeaders(
  init: RequestInit | undefined,
  info: ClientInfo,
): RequestInit {
  const existing: Record<string, string> = {};
  const h = init?.headers;

  if (h instanceof Headers) {
    h.forEach((v, k) => (existing[k] = v));
  } else if (Array.isArray(h)) {
    h.forEach(([k, v]) => (existing[k] = v));
  } else if (h) {
    Object.assign(existing, h);
  }

  return { ...init, headers: { ...clientHeaders(info), ...existing } };
}
