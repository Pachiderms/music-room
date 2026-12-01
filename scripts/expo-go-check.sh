#!/usr/bin/env bash
# Diagnostic du test mobile avec Expo Go. Lecture seule : ne démarre ni n'arrête rien,
# ne modifie aucun fichier, n'affiche aucun secret.
# Usage : scripts/expo-go-check.sh [ip-lan]   (BACKEND_LOG=<fichier> pour chercher le téléphone)
# Code de sortie : 0 si tous les contrôles passent, 1 sinon.
set -uo pipefail

cd "$(git rev-parse --show-toplevel)"
METRO_PORT="${METRO_PORT:-8081}"
BACKEND_PORT="${BACKEND_PORT:-3000}"
HYPERV_VM_CREATOR='{40E0AC32-46A5-438A-A0B2-2B479E8F2E90}' # identifiant public de WSL
status=0

ok()   { echo "  OK  $1"; }
ko()   { echo "  KO  $1"; [ -n "${2:-}" ] && echo "      -> $2"; status=1; }
warn() { echo "  !!  $1"; [ -n "${2:-}" ] && echo "      -> $2"; }

has_powershell() { command -v powershell.exe >/dev/null 2>&1; }
ps() { powershell.exe -NoProfile -Command "$1" 2>/dev/null | tr -d '\r'; }

# Adresse LAN : celle du Wi-Fi Windows sous WSL, sinon la première adresse de la machine.
detect_ip() {
  local ip=""
  if has_powershell; then
    ip=$(ps "(Get-NetIPAddress -AddressFamily IPv4 -InterfaceAlias 'Wi-Fi' -ErrorAction SilentlyContinue | Select-Object -First 1).IPAddress")
  fi
  [ -n "$ip" ] || ip=$(hostname -I 2>/dev/null | awk '{print $1}')
  echo "$ip"
}

IP="${1:-$(detect_ip)}"
if ! [[ "$IP" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}$ ]]; then
  echo "Adresse IP introuvable ou invalide : '$IP'. Passez-la en argument."
  exit 1
fi
echo "Adresse LAN : $IP"

echo "Services"
if docker ps --format '{{.Names}}' 2>/dev/null | grep -q '^music_room_db$'; then
  ok "PostgreSQL (conteneur music_room_db)"
else
  ko "PostgreSQL arrêté" "docker compose up -d postgres mailpit"
fi

code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "http://$IP:$BACKEND_PORT/api/x" || true)
if [ "$code" != "000" ] && [ -n "$code" ]; then
  ok "backend joignable sur $IP:$BACKEND_PORT (HTTP $code)"
else
  ko "backend injoignable sur $IP:$BACKEND_PORT" "cd backend && npm run dev (en arrière-plan)"
fi

echo "Metro"
if curl -s --max-time 5 "http://$IP:$METRO_PORT/status" | grep -q 'packager-status:running'; then
  ok "Metro actif sur $IP:$METRO_PORT"
  manifest=$(curl -s --max-time 10 -H 'expo-platform: android' -H 'Accept: application/expo+json' "http://$IP:$METRO_PORT/")
  if echo "$manifest" | grep -q "\"url\":\"http://$IP:$METRO_PORT/"; then
    ok "le manifeste annonce $IP (le téléphone saura où télécharger)"
  else
    ko "le manifeste n'annonce pas $IP" "relancer Metro avec REACT_NATIVE_PACKAGER_HOSTNAME=$IP npx expo start --lan --port $METRO_PORT"
  fi
  bundle=$(curl -s -o /dev/null -w '%{http_code}' --max-time 90 "http://$IP:$METRO_PORT/index.bundle?platform=android&dev=true&minify=false")
  if [ "$bundle" = "200" ]; then
    ok "le bundle Android se compile et se télécharge"
  else
    ko "le bundle Android répond HTTP $bundle" "lire la sortie de Metro (erreur de compilation ?)"
  fi
else
  ko "Metro injoignable sur $IP:$METRO_PORT" "cd mobile && REACT_NATIVE_PACKAGER_HOSTNAME=$IP npx expo start --lan --port $METRO_PORT (sans CI=1)"
fi

echo "Configuration mobile"
if [ -f mobile/.env ] && grep -q "^EXPO_PUBLIC_API_URL=http://$IP:$BACKEND_PORT$" mobile/.env; then
  ok "mobile/.env pointe vers http://$IP:$BACKEND_PORT"
else
  ko "EXPO_PUBLIC_API_URL ne vaut pas http://$IP:$BACKEND_PORT dans mobile/.env" "corriger la ligne puis redémarrer Metro"
fi
if grep -q 'loadOptional' mobile/src/components/GoogleLoginButton.native.tsx 2>/dev/null; then
  ok "le module Google natif est optionnel (Expo Go ne plantera pas)"
else
  ko "le module Google natif est chargé de façon stricte" "Expo Go affichera « Failed to get NitroModules » : se mettre sur un main à jour, ou make android-build"
fi

if has_powershell; then
  echo "Windows"
  for port in "$METRO_PORT" "$BACKEND_PORT"; do
    n=$(ps "@(Get-NetFirewallHyperVRule | Where-Object { \$_.Enabled -eq 'True' -and \$_.Direction -eq 'Inbound' -and \$_.Action -eq 'Allow' -and (\$_.LocalPorts -contains '$port') }).Count")
    default=$(ps "(Get-NetFirewallHyperVVMSetting -PolicyStore ActiveStore -Name '$HYPERV_VM_CREATOR').DefaultInboundAction")
    if [ "${n:-0}" -gt 0 ] || [ "$default" = "Allow" ]; then
      ok "pare-feu Hyper-V : port $port autorisé en entrée"
    else
      ko "pare-feu Hyper-V : port $port bloqué en entrée" "PowerShell administrateur : New-NetFirewallHyperVRule -Name MusicRoomWSL -DisplayName \"MusicRoom WSL\" -Direction Inbound -VMCreatorId '$HYPERV_VM_CREATOR' -Protocol TCP -LocalPorts $METRO_PORT,$BACKEND_PORT"
    fi
  done
  profile=$(ps "(Get-NetConnectionProfile | Where-Object InterfaceAlias -eq 'Wi-Fi').NetworkCategory")
  if [ "$profile" = "Public" ]; then
    warn "le Wi-Fi Windows est classé « Public »" "si Expo Go n'arrive pas à se connecter malgré des contrôles OK, passer ce réseau en « Privé » (Paramètres Windows, Wi-Fi, propriétés)"
  fi
fi

if [ -n "${BACKEND_LOG:-}" ] && [ -f "$BACKEND_LOG" ]; then
  echo "Téléphone"
  if grep -Eq '"platform":"(android|ios)"' "$BACKEND_LOG"; then
    ok "le backend a reçu au moins une requête d'un téléphone"
  else
    warn "aucune requête de téléphone dans le journal du backend" "ouvrir l'écran de connexion, ou vérifier le port $BACKEND_PORT et EXPO_PUBLIC_API_URL"
  fi
fi

echo
if [ "$status" -eq 0 ]; then
  echo "Tout est prêt. Dans Expo Go : exp://$IP:$METRO_PORT"
else
  echo "Des contrôles ont échoué : corrigez-les avant d'ouvrir Expo Go."
fi
exit "$status"
