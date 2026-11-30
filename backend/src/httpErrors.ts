import { Response } from 'express';

interface Messages {
  fallback: string;
  unauthorized?: string;
  notFound?: string;
  // Champs ajoutés à toute réponse d'erreur (ex : success: false attendu par le mobile).
  extra?: Record<string, unknown>;
}

// Traduit une erreur de service en réponse HTTP. Le message d'une erreur inconnue
// n'est jamais renvoyé au client (il peut contenir des détails internes) : il est journalisé.
export function fail(res: Response, error: any, m: Messages) {
  const msg = error?.message;
  const reply = (status: number, text: string) =>
    res.status(status).json({ ...m.extra, error: text });

  if (msg === 'Unauthorized') {
    return reply(403, m.unauthorized ?? 'Action interdite.');
  }
  if (
    msg === 'Playlist not found' ||
    msg === 'Playlist item not found' ||
    msg === 'Vote not found' ||
    msg === 'User not found'
  ) {
    return reply(404, m.notFound ?? 'Ressource introuvable.');
  }
  if (msg === 'Track already in playlist') {
    return reply(409, 'Ce morceau est déjà dans la playlist.');
  }
  if (msg === 'Invalid role') {
    return reply(400, 'Rôle invalide.');
  }
  if (msg === 'Owner cannot be added as member') {
    return reply(400, 'Le propriétaire est déjà membre de sa playlist.');
  }
  if (error?.code === 'P2002') {
    return reply(409, 'Cet élément existe déjà.');
  }
  if (error?.code === 'P2034') {
    return reply(409, 'Opération simultanée détectée, veuillez réessayer.');
  }

  console.error(`${m.fallback} :`, error);
  return reply(500, m.fallback);
}
