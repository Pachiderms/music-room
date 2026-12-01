/**
 * Charge un module natif qui peut être absent (par exemple dans Expo Go).
 * Retourne `null` au lieu de faire planter l'application.
 */
export function loadOptional<T>(loader: () => T): T | null {
  try {
    return loader();
  } catch {
    return null;
  }
}
