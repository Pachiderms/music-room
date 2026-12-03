// Logique de file d'attente et d'état de lecture, sans React Native : testable avec Node.
// L'ordre de la file est TOUJOURS celui du back-end (position, classée par votes) : on ne
// trie, ne mélange ni ne réordonne jamais ici.

import { PlaylistItem } from "../types";

export type PlaybackState =
  | "idle" // rien sur la platine
  | "loading" // source en cours de chargement
  | "playing"
  | "paused"
  | "unavailable" // le back-end ne fournit pas d'extrait audio pour ce morceau
  | "error"; // la source est fournie mais ne se lit pas

export function hasPreview(item: PlaylistItem): boolean {
  return !!item.track.previewUrl;
}

export function indexOfItem(queue: PlaylistItem[], itemId: string): number {
  return queue.findIndex((i) => i.id === itemId);
}

// Ligne voisine du morceau courant (offset -1 : précédent, +1 : suivant), ou null en bout de file.
// Si le morceau courant a disparu de la file (retiré par quelqu'un d'autre), `lastIndex` est
// sa dernière position connue : la ligne qui a pris sa place devient « le suivant ».
export function neighbour(
  queue: PlaylistItem[],
  itemId: string,
  lastIndex: number,
  offset: -1 | 1,
): PlaylistItem | null {
  const index = indexOfItem(queue, itemId);
  const target = index >= 0 ? index + offset : offset > 0 ? lastIndex : lastIndex - 1;
  return queue[target] ?? null;
}

// Suivant à jouer automatiquement : on saute les morceaux sans extrait audio.
export function nextPlayable(
  queue: PlaylistItem[],
  itemId: string,
  lastIndex: number,
): PlaylistItem | null {
  const index = indexOfItem(queue, itemId);
  const start = index >= 0 ? index + 1 : lastIndex;
  for (let i = Math.max(0, start); i < queue.length; i++) {
    if (hasPreview(queue[i])) return queue[i];
  }
  return null;
}

interface StateInput {
  hasCurrent: boolean;
  hasSource: boolean; // le morceau a une previewUrl
  error: boolean;
  loaded: boolean;
  buffering: boolean;
  playing: boolean;
}

export function playbackState(s: StateInput): PlaybackState {
  if (!s.hasCurrent) return "idle";
  if (!s.hasSource) return "unavailable";
  if (s.error) return "error";
  if (s.playing) return "playing";
  if (!s.loaded || s.buffering) return "loading";
  return "paused";
}

// Part de la durée écoulée, entre 0 et 1 (0 tant que la durée est inconnue).
export function progressRatio(position: number, duration: number): number {
  if (!(duration > 0)) return 0;
  return Math.min(1, Math.max(0, position / duration));
}

// Position demandée par un appui sur la règle : fraction de la largeur -> secondes.
export function seekTarget(fraction: number, duration: number): number {
  if (!(duration > 0)) return 0;
  return Math.min(duration, Math.max(0, fraction * duration));
}

export const STATE_MESSAGE: Record<PlaybackState, string> = {
  idle: "",
  loading: "LOADING…",
  playing: "",
  paused: "",
  unavailable: "NO AUDIO FOR THIS TRACK: THE SERVER PROVIDES NO PREVIEW.",
  error: "THE AUDIO SOURCE COULD NOT BE PLAYED.",
};
