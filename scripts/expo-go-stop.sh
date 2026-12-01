#!/usr/bin/env bash
# Arrête ce que le test Expo Go a lancé (Metro, backend, conteneurs) et vérifie que les ports sont libres.
# Usage : scripts/expo-go-stop.sh [--dry-run] [--clean]
#   --dry-run : affiche ce qui serait fait, ne touche à rien.
#   --clean   : en plus, remet mobile/.env par défaut et signale la règle de pare-feu Windows à retirer.
# Ne tue que des processus dont le répertoire courant est dans ce dépôt, par PID (jamais `pkill -f`).
# Ne supprime jamais la base (volumes) ni les .env : voir `make clean` pour cela.
set -uo pipefail

ROOT=$(git rev-parse --show-toplevel)
cd "$ROOT"
BACKEND_PORT="${BACKEND_PORT:-3000}"
METRO_PORT="${METRO_PORT:-8081}"
DRY=0
CLEAN=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --clean) CLEAN=1 ;;
    -h|--help) sed -n '2,8p' "$0"; exit 0 ;;
    *) echo "Option inconnue : $arg (voir --help)"; exit 2 ;;
  esac
done

say()  { echo "  $1"; }
todo() { if [ "$DRY" -eq 1 ]; then echo "  [simulation] $1"; else echo "  $1"; fi; }

# Processus à ne jamais toucher : ce script et ses ancêtres (le shell qui l'a lancé).
protected=" "
p=$$
while [ -n "$p" ] && [ "$p" -gt 1 ] 2>/dev/null; do
  protected="$protected$p "
  p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
done

in_repo() {
  local cwd
  cwd=$(readlink "/proc/$1/cwd" 2>/dev/null) || return 1
  case "$cwd" in "$ROOT"|"$ROOT"/*) return 0 ;; esac
  return 1
}

port_pids() { ss -ltnpH "sport = :$1" 2>/dev/null | grep -o 'pid=[0-9]*' | cut -d= -f2 | sort -u; }
port_busy() { [ -n "$(ss -ltnH "sport = :$1" 2>/dev/null)" ]; }

echo "Processus du dépôt"
targets=""
for port in "$BACKEND_PORT" "$METRO_PORT"; do
  for pid in $(port_pids "$port"); do
    if in_repo "$pid"; then
      targets="$targets $pid"
    else
      say "port $port occupé par un processus hors du dépôt (PID $pid, $(ps -o comm= -p "$pid" 2>/dev/null)) : non touché"
    fi
  done
done
# Processus orphelins sans port ouvert (observateur tsx watch, wrapper npm, Metro).
while read -r pid args; do
  case "$protected" in *" $pid "*) continue ;; esac
  case "$args" in *"tsx watch"*|*"expo start"*) in_repo "$pid" && targets="$targets $pid" ;; esac
done < <(ps -eo pid=,args=)

targets=$(echo "$targets" | tr ' ' '\n' | grep -E '^[0-9]+$' | sort -un | tr '\n' ' ')
if [ -z "$targets" ]; then
  say "aucun processus Metro ou backend à arrêter"
else
  for pid in $targets; do
    todo "arrêt du PID $pid ($(ps -o args= -p "$pid" 2>/dev/null | cut -c1-70))"
    [ "$DRY" -eq 1 ] || kill "$pid" 2>/dev/null
  done
  if [ "$DRY" -eq 0 ]; then
    sleep 2
    for pid in $targets; do
      kill -0 "$pid" 2>/dev/null && say "le PID $pid tourne encore : kill -9 $pid si nécessaire"
    done
  fi
fi

echo "Conteneurs"
todo "docker compose down (les données de la base sont conservées)"
if [ "$DRY" -eq 0 ]; then docker compose down 2>&1 | sed 's/^/  /' | tail -4; fi

if [ "$CLEAN" -eq 1 ]; then
  echo "Nettoyage"
  default=$(grep -E '^EXPO_PUBLIC_API_URL=' mobile/.env.example | head -1)
  if [ -f mobile/.env ] && ! grep -qxF "$default" mobile/.env; then
    todo "mobile/.env : EXPO_PUBLIC_API_URL remis à la valeur par défaut (hors dépôt, ignoré par git)"
    [ "$DRY" -eq 1 ] || sed -i "s|^EXPO_PUBLIC_API_URL=.*|$default|" mobile/.env
  else
    say "mobile/.env déjà par défaut"
  fi
  if command -v powershell.exe >/dev/null 2>&1; then
    n=$(powershell.exe -NoProfile -Command "@(Get-NetFirewallHyperVRule -Name MusicRoomWSL -ErrorAction SilentlyContinue).Count" 2>/dev/null | tr -d '\r')
    if [ "${n:-0}" -gt 0 ]; then
      say "règle de pare-feu Hyper-V « MusicRoomWSL » présente (ports ouverts au réseau)."
      say "à retirer par vous, PowerShell administrateur : Remove-NetFirewallHyperVRule -Name MusicRoomWSL"
    else
      say "aucune règle de pare-feu « MusicRoomWSL »"
    fi
  fi
  say "conservés : .env et secrets, base de données (make clean l'efface), mobile/android (rm -rf mobile/android)"
fi

echo "Ports"
status=0
for port in "$BACKEND_PORT" "$METRO_PORT" 5432 8025; do
  if [ "$DRY" -eq 1 ]; then
    port_busy "$port" && say "port $port : occupé (avant arrêt)" || say "port $port : libre"
  elif port_busy "$port"; then
    say "KO port $port toujours occupé"; status=1
  else
    say "OK port $port libre"
  fi
done
exit "$status"
