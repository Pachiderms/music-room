// Journal des actions : une ligne JSON par événement, écrite sur la sortie standard.
// Sans état local : chaque instance écrit sur sa sortie, la plateforme d'hébergement
// (docker logs, journald, collecteur) agrège. Jamais de secret ici : ni jeton, ni mot de
// passe, ni corps de requête, ni query string, ni adresse e-mail.

export interface ClientInfo {
  platform: string;
  device: string;
  appVersion: string;
}

// Pendant les tests, rien n'est écrit par défaut (les tests installent leur propre destination).
const defaultSink = (line: string) => {
  if (process.env.NODE_ENV !== 'test') console.log(line);
};
let sink: (line: string) => void = defaultSink;

// Pour les tests : remplace la destination du journal.
export function setLogSink(fn: (line: string) => void) {
  sink = fn;
}
export function resetLogSink() {
  sink = defaultSink;
}

export function logAction(entry: Record<string, unknown>) {
  sink(JSON.stringify({ time: new Date().toISOString(), ...entry }));
}

const SAFE_CLIENT_VALUE = /^[A-Za-z0-9 ._+()/,:-]{1,64}$/;

// Valeur fournie par le client : jamais de confiance. Absente → 'unknown' ;
// présente mais hors du jeu de caractères attendu → 'invalid'.
export function cleanClientValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'unknown';
  if (typeof value !== 'string') return 'invalid';
  return SAFE_CLIENT_VALUE.test(value) ? value : 'invalid';
}

export function clientFromHeaders(
  header: (name: string) => string | undefined,
): ClientInfo {
  return {
    platform: cleanClientValue(header('x-client-platform')),
    device: cleanClientValue(header('x-client-device')),
    appVersion: cleanClientValue(header('x-client-app-version')),
  };
}

export function clientFromObject(value: unknown): ClientInfo {
  const o = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  return {
    platform: cleanClientValue(o.platform),
    device: cleanClientValue(o.device),
    appVersion: cleanClientValue(o.appVersion),
  };
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

// Chemin sans query string, identifiants remplacés, longueur bornée.
export function routeOf(originalUrl: string): string {
  const path = originalUrl.split('?')[0].replace(UUID, ':id');
  return path.length > 120 ? `${path.slice(0, 120)}…` : path;
}
