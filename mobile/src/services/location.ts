import * as Location from "expo-location";

export type PositionResult =
  | { ok: true; latitude: number; longitude: number }
  | { ok: false; reason: string };

// Position actuelle, avec demande d'autorisation (au premier usage seulement : jamais au
// lancement). La position n'est envoyée au back-end que pour un événement à restriction
// géographique, et jamais enregistrée par l'application.
export async function getPosition(): Promise<PositionResult> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      return { ok: false, reason: "Autorisation de localisation refusée : activez-la dans les réglages du téléphone." };
    }
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    return { ok: true, latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch {
    return { ok: false, reason: "Position indisponible : activez la localisation du téléphone." };
  }
}
