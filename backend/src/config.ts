// Lecture de la configuration à chaque appel : aucun état conservé dans le processus.

// Origines autorisées pour CORS (clients web). Les applications natives n'envoient pas d'Origin.
export function corsOrigins(): string[] {
  const raw =
    process.env.CORS_ORIGINS ?? 'http://localhost:8081,http://localhost:19006';
  return raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
}

export function isOriginAllowed(origin: string | undefined): boolean {
  // Pas d'en-tête Origin : client non navigateur (mobile natif, curl), CORS ne s'applique pas.
  if (!origin) return true;
  return corsOrigins().includes(origin);
}

// Nombre de proxys de confiance devant l'API (pour req.ip). 0 par défaut :
// sans proxy, X-Forwarded-For est ignoré et ne peut pas servir à contourner la limitation.
export function trustProxy(): number {
  const n = Number(process.env.TRUST_PROXY ?? 0);
  return Number.isInteger(n) && n >= 0 ? n : 0;
}
