// Mise à jour de la liste des morceaux d'une playlist à partir des événements Socket.IO.
// Fonctions pures : elles renvoient une nouvelle liste, sans modifier l'ancienne.
// Toutes sont idempotentes : recevoir deux fois le même événement (réponse REST puis
// diffusion Socket.IO) donne le même résultat.

import { PlaylistItem } from "../types";

const byPosition = (a: PlaylistItem, b: PlaylistItem) => a.position - b.position;

// Un morceau vient d'être ajouté.
export function applyTrackAdded(items: PlaylistItem[], added: PlaylistItem): PlaylistItem[] {
  if (items.some((i) => i.id === added.id)) return items;
  return [...items, { ...added, votes: added.votes ?? [] }].sort(byPosition);
}

// Un morceau a été retiré. Le back-end envoie l'id du morceau (track.id), pas celui de la ligne.
export function applyTrackRemoved(items: PlaylistItem[], trackId: string): PlaylistItem[] {
  return items.filter((i) => i.track.id !== trackId);
}

// Un utilisateur a voté pour une ligne. Règle du back-end : un seul vote par utilisateur
// et par playlist, donc son ancien vote (sur une autre ligne) disparaît.
export function applyVoteAdded(
  items: PlaylistItem[],
  itemId: string,
  userId: string,
): PlaylistItem[] {
  return items.map((item) => {
    const others = item.votes.filter((v) => v.userId !== userId);
    return item.id === itemId ? { ...item, votes: [...others, { userId }] } : { ...item, votes: others };
  });
}

// Un utilisateur a retiré son vote d'une ligne.
export function applyVoteRemoved(
  items: PlaylistItem[],
  itemId: string,
  userId: string,
): PlaylistItem[] {
  return items.map((item) =>
    item.id === itemId
      ? { ...item, votes: item.votes.filter((v) => v.userId !== userId) }
      : item,
  );
}

// Le back-end a reclassé les morceaux : la liste reçue fait foi.
export function applyReordered(items: PlaylistItem[]): PlaylistItem[] {
  return [...items].sort(byPosition);
}

// Ligne pour laquelle l'utilisateur a voté (au plus une), ou null.
export function votedItemId(items: PlaylistItem[], userId: string): string | null {
  return items.find((i) => i.votes.some((v) => v.userId === userId))?.id ?? null;
}
