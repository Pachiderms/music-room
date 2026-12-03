import { Platform } from "react-native";

// Adresse du back-end. Valeur par défaut : EXPO_PUBLIC_API_URL (fichier mobile/.env), sinon
// l'adresse de l'émulateur. Elle peut être remplacée dans l'application (écran Settings,
// voir BackendContext) : le sujet exige une adresse configurable pour les tests.
const PLATFORM_DEFAULT = Platform.select({
  android: "http://10.0.2.2:3000",
  ios: "http://localhost:3000",
  web: "http://localhost:3000",
});

export const DEFAULT_API_URL = (process.env.EXPO_PUBLIC_API_URL || PLATFORM_DEFAULT || "").replace(/\/+$/, "");

// Adresse courante : une seule variable lue partout (REST, Socket.IO, déconnexion).
// Elle ne change que via setCurrentApiUrl, appelé par BackendContext.
let currentApiUrl = DEFAULT_API_URL;

export const getApiUrl = () => currentApiUrl;
export const getApiBaseUrl = () => `${currentApiUrl}/api`;
export function setCurrentApiUrl(url: string) {
  currentApiUrl = url;
}
