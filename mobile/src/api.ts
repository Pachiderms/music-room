import { Platform } from "react-native";
import * as Device from "expo-device";
import Constants from "expo-constants";

import { ClientInfo, withClientHeaders } from "./client";

// Plateforme, modèle d'appareil et version de l'application, envoyés avec chaque action.
export function getClientInfo(): ClientInfo {
  return {
    platform: Platform.OS,
    device: Device.modelName ?? (Platform.OS === "web" ? "web-browser" : "unknown"),
    appVersion: Constants.expoConfig?.version ?? "unknown",
  };
}

// Remplace `fetch` pour tout appel au back-end : le serveur journalise chaque action
// avec l'identité du client.
export function apiFetch(input: RequestInfo | URL, init?: RequestInit) {
  return fetch(input, withClientHeaders(init, getClientInfo()));
}
