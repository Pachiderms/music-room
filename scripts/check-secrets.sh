#!/usr/bin/env bash
# Échoue si un fichier suivi par git ressemble à un secret.
# N'affiche jamais la valeur trouvée : seulement le fichier et la ligne.
# Limite : ne détecte pas les mots de passe en clair sans format reconnaissable.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
status=0

# 1. Fichiers qui ne doivent jamais être suivis (.env.example reste autorisé).
forbidden=$(git ls-files |
  grep -E '(^|/)\.env($|\.)|\.(pem|key|p8|p12|jks|mobileprovision)$' |
  grep -vE '(^|/)\.env\.example$' || true)

if [ -n "$forbidden" ]; then
  echo "Fichiers sensibles suivis par git :"
  echo "$forbidden"
  status=1
fi

# 2. Contenus au format reconnaissable.
patterns=(
  '-----BEGIN ([A-Z]+ )?PRIVATE KEY-----'
  'AKIA[0-9A-Z]{16}'
  'AIza[0-9A-Za-z_-]{35}'
  'GOCSPX-[0-9A-Za-z_-]{20,}'
  'gh[pousr]_[0-9A-Za-z]{36}'
  'github_pat_[0-9A-Za-z_]{60,}'
  '(sk|rk)_live_[0-9A-Za-z]{20,}'
  'eyJ[0-9A-Za-z_-]{10,}\.eyJ[0-9A-Za-z_-]{10,}\.[0-9A-Za-z_-]{10,}'
)

for pattern in "${patterns[@]}"; do
  rc=0
  matches=$(git grep -I -n -E -e "$pattern") || rc=$?

  # git grep : 0 = trouvé, 1 = rien, autre = erreur (on échoue).
  if [ "$rc" -eq 0 ]; then
    echo "Secret probable (motif : $pattern) :"
    echo "$matches" | cut -d: -f1,2
    status=1
  elif [ "$rc" -ne 1 ]; then
    echo "Erreur de git grep sur le motif : $pattern"
    exit 2
  fi
done

if [ "$status" -eq 0 ]; then
  echo "Aucun secret détecté."
fi

exit "$status"
