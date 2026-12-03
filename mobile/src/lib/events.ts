// Règles de saisie d'un événement (playlist avec vote restreint). Sans React Native : testable.
// Le back-end reste seul juge du droit de voter ; ces contrôles évitent seulement d'envoyer
// un formulaire absurde. PROPOSÉ : voir docs/frontend-backend-contracts.md, « events ».

export type VoteLicense = "EVERYONE" | "INVITED" | "GEO_TIME";

export interface EventForm {
  license: VoteLicense;
  startsAt: Date | null;
  endsAt: Date | null;
  latitude: number | null;
  longitude: number | null;
  radiusMeters: number;
}

export const MIN_RADIUS = 10;
export const MAX_RADIUS = 50_000;

// Message d'erreur, ou null si le formulaire est acceptable.
export function eventFormError(form: EventForm, now: Date = new Date()): string | null {
  if (form.license !== "GEO_TIME") return null;
  if (!form.startsAt || !form.endsAt) return "Indiquez le début et la fin du vote.";
  if (form.endsAt <= form.startsAt) return "La fin doit être après le début.";
  if (form.endsAt <= now) return "La fenêtre de vote est déjà passée.";
  if (form.latitude === null || form.longitude === null) return "Définissez le lieu avec votre position.";
  if (!Number.isInteger(form.radiusMeters) || form.radiusMeters < MIN_RADIUS || form.radiusMeters > MAX_RADIUS) {
    return `Rayon entre ${MIN_RADIUS} et ${MAX_RADIUS} mètres.`;
  }
  return null;
}

// Lit « 2026-12-24 20:30 » (heure locale du téléphone) ; null si illisible. Sans bibliothèque :
// le format est imposé et expliqué dans le champ.
export function parseLocalDateTime(text: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const date = new Date(y, mo - 1, d, h, mi);
  const same = date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d && date.getHours() === h && date.getMinutes() === mi;
  return same ? date : null;
}
