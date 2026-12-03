// Les pochettes enregistrées par le back-end sont en « cover_medium » (250 px). Pour le Cinema
// Mode on demande la version plus grande du même fichier chez Deezer (même schéma d'adresse).
// Si l'adresse n'a pas la forme attendue, on la garde telle quelle.
export function largeCover(url: string | null): string | null {
  if (!url) return null;
  return url.replace(/\/(\d+)x\1-/, "/1000x1000-");
}
