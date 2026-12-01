#!/usr/bin/env bash
# Tests de scripts/expo-go-stop.sh avec de faux serveurs sur des ports de test.
# Ne touche ni à la base ni à vos .env : mobile/.env est sauvegardé puis restauré.
set -uo pipefail

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"
IN_PORT=13000    # faux backend lancé dans le dépôt
OUT_PORT=18081   # faux Metro lancé hors du dépôt
fails=0
bak=$(mktemp)
[ -f mobile/.env ] && cp mobile/.env "$bak"

listener() { (cd "$1" && setsid node -e "require('http').createServer().listen($2)" >/dev/null 2>&1 &); sleep 1; }
busy() { [ -n "$(ss -ltnH "sport = :$1" 2>/dev/null)" ]; }
cleanup() {
  for port in $IN_PORT $OUT_PORT; do
    for pid in $(ss -ltnpH "sport = :$port" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2); do kill "$pid" 2>/dev/null; done
  done
  [ -s "$bak" ] && cp "$bak" mobile/.env; rm -f "$bak"
}
trap cleanup EXIT
check() { if [ "$2" = "ok" ]; then echo "  ok  $1"; else echo "  ÉCHEC  $1"; fails=$((fails+1)); fi; }
run() { BACKEND_PORT=$IN_PORT METRO_PORT=$OUT_PORT scripts/expo-go-stop.sh "$@" >/dev/null 2>&1; }

echo "1. --dry-run ne tue rien"
listener "$ROOT/backend" $IN_PORT
run --dry-run
busy $IN_PORT && check "le serveur du dépôt tourne encore" ok || check "le serveur du dépôt tourne encore" ko

echo "2. arrêt réel : le serveur du dépôt est arrêté"
run
busy $IN_PORT && check "le serveur du dépôt est arrêté" ko || check "le serveur du dépôt est arrêté" ok

echo "3. un processus hors du dépôt n'est pas touché"
listener /tmp $OUT_PORT
run
busy $OUT_PORT && check "le serveur extérieur tourne encore" ok || check "le serveur extérieur tourne encore" ko

echo "4. code de sortie 1 quand un port reste occupé"
run; [ $? -eq 1 ] && check "exit 1" ok || check "exit 1" ko

echo "5. --clean remet mobile/.env par défaut"
echo "EXPO_PUBLIC_API_URL=http://10.0.0.9:3000" > mobile/.env
run --clean
grep -qxF "$(grep -E '^EXPO_PUBLIC_API_URL=' mobile/.env.example | head -1)" mobile/.env && check "valeur par défaut rétablie" ok || check "valeur par défaut rétablie" ko

echo "6. sans --clean, mobile/.env est conservé"
echo "EXPO_PUBLIC_API_URL=http://10.0.0.9:3000" > mobile/.env
run
grep -q '10.0.0.9' mobile/.env && check "mobile/.env conservé" ok || check "mobile/.env conservé" ko

echo
[ "$fails" -eq 0 ] && echo "Tous les tests passent." || echo "$fails test(s) en échec."
exit $((fails > 0))
