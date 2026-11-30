#!/usr/bin/env bash
# Échoue si un fichier suivi par git ressemble à un secret.
# N'affiche jamais la valeur trouvée : seulement le fichier et la ligne.
# Détecte aussi les mots de passe en clair dans les fichiers de configuration
# (YAML, URL avec identifiants, .env.example). Limite : n'analyse pas l'historique git.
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
  '\$2[aby]\$[0-9]{2}\$[./A-Za-z0-9]{53}'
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

# 3. Mots de passe en clair dans les fichiers YAML (docker-compose, CI, ...).
#    Une valeur doit venir d'une variable (${...} ou $(...)), jamais d'un littéral.
rc=0
yaml_hits=$(git grep -I -n -E \
  '^[[:space:]]*-?[[:space:]]*[A-Za-z0-9_]*(PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE_KEY)[A-Za-z0-9_]*[[:space:]]*:[[:space:]]*["'"'"']?[^"'"'"'[:space:]$#]' \
  -- '*.yml' '*.yaml') || rc=$?
if [ "$rc" -eq 0 ]; then
  echo "Mot de passe ou secret littéral dans un fichier YAML :"
  echo "$yaml_hits" | cut -d: -f1,2
  status=1
elif [ "$rc" -ne 1 ]; then
  echo "Erreur de git grep (YAML)"; exit 2
fi

# 4. Identifiants dans une URL (utilisateur et mot de passe avant l'arobase).
#    Autorisé : variable ($...) ou valeur factice (MOT_DE_PASSE, CHANGE_ME, ...).
placeholder='^(\$|MOT_DE_PASSE|CHANGE_ME|GENERE|VOTRE|PASSWORD$|\*+$|<)'
rc=0
url_hits=$(git grep -I -n -o -E '[a-z][a-z0-9+.-]*://[^/[:space:]:@]+:[^/[:space:]@]+@' \
  -- . ':!package-lock.json' ':!*/package-lock.json') || rc=$?
if [ "$rc" -eq 0 ]; then
  bad=""
  while IFS= read -r hit; do
    rest=${hit#*://}; pass=${rest#*:}; pass=${pass%@}
    if ! grep -qE "$placeholder" <<<"$pass"; then
      bad+="$(cut -d: -f1,2 <<<"$hit")"$'\n'
    fi
  done <<<"$url_hits"
  if [ -n "$bad" ]; then
    echo "Identifiants littéraux dans une URL :"
    printf '%s' "$bad"
    status=1
  fi
elif [ "$rc" -ne 1 ]; then
  echo "Erreur de git grep (URL)"; exit 2
fi

# 5. Les .env.example ne contiennent que des valeurs factices pour les champs sensibles.
for f in $(git ls-files | grep -E '(^|/)\.env\.example$'); do
  while IFS= read -r line; do
    value=$(sed -E 's/^[^=]*=//; s/\r$//; s/^["'"'"']//; s/["'"'"']$//' <<<"$line")
    if ! grep -qE '^(GENERE_PAR_MAKE_ENV|CHANGE_ME|VOTRE_[A-Z_]+|<.*>)?$' <<<"$value"; then
      echo "Valeur non factice dans $f : $(sed -E 's/=.*//' <<<"$line")"
      status=1
    fi
  done < <(grep -E '^[A-Za-z0-9_]*(PASSWORD|SECRET|TOKEN|API_KEY|PRIVATE_KEY)[A-Za-z0-9_]*=' "$f" || true)
done

if [ "$status" -eq 0 ]; then
  echo "Aucun secret détecté."
fi

exit "$status"
