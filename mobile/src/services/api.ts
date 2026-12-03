// Instance de l'API branchée sur React Native : adresse du back-end, en-têtes d'identification
// du client (journal serveur) et jeton de la session courante.

import { API_BASE_URL } from "../config";
import { apiFetch } from "../api";
import { createApi } from "./endpoints";
import { createHttp } from "./http";

let currentToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

// Appelés par AuthContext : l'API lit le jeton ici, les écrans n'ont jamais à le passer.
export function setApiToken(token: string | null) {
  currentToken = token;
}

export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

export const api = createApi(
  createHttp({
    baseUrl: API_BASE_URL,
    fetchFn: apiFetch,
    getToken: () => currentToken,
    onUnauthorized: () => onSessionExpired?.(),
  }),
);
