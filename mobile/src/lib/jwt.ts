// Lecture de l'identifiant utilisateur dans le JWT. La signature est vérifiée par le serveur,
// jamais ici : cette valeur sert seulement à l'affichage (« YOU », mes votes).

function decodeBase64Url(text: string): string {
  const base64 = text.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  return atob(padded);
}

export function userIdFromToken(token: string): string | null {
  try {
    const payload = JSON.parse(decodeBase64Url(token.split(".")[1] ?? ""));
    return typeof payload.userId === "string" ? payload.userId : null;
  } catch {
    return null;
  }
}
