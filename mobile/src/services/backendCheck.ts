// Vérifie qu'une adresse répond bien comme le back-end Music Room. Sans React Native.
//
// On appelle une route qui n'existe pas : le back-end répond alors un 404 JSON de la forme
// { "error": "Route introuvable." }. Une page web, un autre serveur ou un code différent
// ne passent pas. (Si le back-end gagne une route de santé, c'est ici qu'il faut l'utiliser.)

export type BackendCheck = { ok: true } | { ok: false; reason: string };

export async function checkBackend(url: string, fetchFn: typeof fetch, timeoutMs = 6000): Promise<BackendCheck> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchFn(`${url}/api/ping`, { signal: controller.signal });
    const data = await response.json().catch(() => null);
    if (response.status === 404 && data && typeof data.error === "string") return { ok: true };
    return { ok: false, reason: "Le serveur répond, mais ce n'est pas un back-end Music Room." };
  } catch {
    return { ok: false, reason: "Serveur injoignable : vérifiez l'adresse, le Wi-Fi et le pare-feu." };
  } finally {
    clearTimeout(timer);
  }
}
