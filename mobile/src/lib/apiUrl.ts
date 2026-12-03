// Validation de l'adresse du back-end saisie dans les réglages. Sans React Native : testable.

// Renvoie l'adresse nettoyée (« http://192.168.1.42:3000 »), ou null si elle est inutilisable.
// - schéma http ou https obligatoire (le téléphone ne sait pas deviner)
// - pas d'identifiant:mot de passe dans l'adresse (ils finiraient dans les journaux)
// - on retire les « / » finaux et un éventuel « /api » : l'application l'ajoute elle-même
export function normalizeApiUrl(input: string): string | null {
  const text = input.trim();
  if (!/^https?:\/\//i.test(text)) return null;

  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (!url.hostname || url.username || url.password || url.search || url.hash) return null;

  const path = url.pathname.replace(/\/+$/, "").replace(/\/api$/i, "");
  return `${url.protocol}//${url.host}${path}`;
}

// Le réseau chiffre-t-il la connexion ? Sert à avertir (http toléré pour les tests en local).
export function isSecure(url: string): boolean {
  return url.toLowerCase().startsWith("https://");
}
