// Mise en forme des textes (durées, codes de catalogue). Sans dépendance à React Native.

// 221 -> "03:41"
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

// Durée totale d'une liste de morceaux, en minutes : 3420 -> "57 MIN"
export function formatTotalMinutes(durations: number[]): string {
  const total = durations.reduce((sum, d) => sum + d, 0);
  return `${Math.round(total / 60)} MIN`;
}

// "01", "02"... : numéro de ligne dans une liste.
export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

// Petit hachage stable (même texte -> même nombre). Sert uniquement à la présentation.
export function hashString(text: string): number {
  let h = 5381;
  for (let i = 0; i < text.length; i++) {
    h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  }
  return h;
}

// Code de catalogue affiché sur les objets, dans l'esprit du prototype : "MX-003".
// Dérivé de l'identifiant : c'est un habillage visuel, pas une donnée du back-end.
export function catalogCode(prefix: string, id: string): string {
  return `${prefix}-${String((hashString(id) % 900) + 100)}`;
}

// "2026-11-30T10:00:00Z" -> "30.11.2026"
export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getUTCDate()).padStart(2, "0");
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getUTCFullYear()}`;
}
