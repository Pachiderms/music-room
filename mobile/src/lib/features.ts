// Fonctions dont l'interface est prête mais que le back-end ne propose pas encore.
// Tout est ÉTEINT par défaut : tant qu'un drapeau n'est pas allumé, l'écran affiche
// « indisponible » au lieu d'appeler une route qui n'existe pas (404) ou d'inventer une réponse.
// Les routes attendues sont décrites dans docs/frontend-backend-contracts.md.
//
// On allume avec EXPO_PUBLIC_FEATURES="reorder,discovery" (mobile/.env) une fois la route livrée.

export const FEATURE_NAMES = ["reorder", "discovery", "profile", "friends", "events", "googleLink"] as const;
export type Feature = (typeof FEATURE_NAMES)[number];
export type Features = Record<Feature, boolean>;

export function parseFeatures(raw: string | undefined): Features {
  const wanted = new Set((raw ?? "").split(",").map((s) => s.trim()).filter(Boolean));
  const result = {} as Features;
  for (const name of FEATURE_NAMES) result[name] = wanted.has(name);
  return result;
}
