#!/usr/bin/env bash
# Tests de check-secrets.sh dans des dépôts temporaires.
# Les faux secrets sont assemblés à l'exécution pour ne pas figurer dans le dépôt.
set -euo pipefail

scanner="$(cd "$(dirname "$0")" && pwd)/check-secrets.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
failures=0

repeat() { printf "%${2}s" '' | tr ' ' "$1"; }

# check <nom> <code attendu> <fichier> <contenu>
check() {
  local name=$1 expected=$2 file=$3 content=$4
  local repo="$work/repo" actual=0 output

  rm -rf "$repo"
  git init -q "$repo"
  mkdir -p "$repo/$(dirname "$file")"
  printf '%s\n' "$content" > "$repo/$file"
  git -C "$repo" add -f -- "$file"

  output=$(cd "$repo" && bash "$scanner" 2>&1) || actual=$?

  if [ "$actual" -ne "$expected" ]; then
    echo "ÉCHEC : $name (code $actual, attendu $expected)"
    failures=$((failures + 1))
  elif [ "$expected" -eq 1 ] && [ "$file" = "config.txt" ] &&
    grep -qF -- "$content" <<<"$output"; then
    echo "ÉCHEC : $name (le secret apparaît dans la sortie)"
    failures=$((failures + 1))
  else
    echo "ok : $name"
  fi
}

check "fichier ordinaire accepté" 0 src/index.ts "const port = 3000;"
check ".env.example accepté" 0 backend/.env.example "JWT_SECRET=CHANGE_ME"
check ".env refusé" 1 .env "A=1"
check ".env imbriqué refusé" 1 backend/.env "A=1"
check ".env.local refusé" 1 mobile/.env.local "A=1"
check "fichier de clé refusé" 1 certs/server.pem "contenu"
check "clé privée refusée" 1 config.txt "-----BEGIN RSA PRIVATE ""KEY-----"
check "clé AWS refusée" 1 config.txt "AKIA$(repeat A 16)"
check "clé Google API refusée" 1 config.txt "AIza$(repeat a 35)"
check "secret OAuth Google refusé" 1 config.txt "GOCSPX-$(repeat a 28)"
check "token GitHub refusé" 1 config.txt "ghp_$(repeat a 36)"
check "token GitHub fin refusé" 1 config.txt "github_pat_$(repeat a 70)"
check "clé live refusée" 1 config.txt "sk_live_$(repeat a 24)"
check "JWT refusé" 1 config.txt "eyJ$(repeat a 20).eyJ$(repeat b 20).$(repeat c 20)"
check "hash bcrypt refusé" 1 config.txt "$(printf '%s' '$2b$10$')$(repeat a 53)"
check "mot de passe YAML littéral refusé" 1 docker-compose.yml "    POSTGRES_PASSWORD: $(repeat x 10)"
check "mot de passe YAML entre guillemets refusé" 1 docker-compose.yml "      JWT_SECRET: \"$(repeat x 10)\""
check "mot de passe YAML via variable accepté" 0 docker-compose.yml '    POSTGRES_PASSWORD: "${POSTGRES_PASSWORD:?manquant}"'
check "clé YAML sans valeur sensible acceptée" 0 docker-compose.yml "    POSTGRES_USER: musicroom"
check "URL avec mot de passe littéral refusée" 1 backend/.env.example "DATABASE_URL=\"postgresql://app:$(repeat x 10)@localhost/db\""
check "URL avec mot de passe factice acceptée" 0 backend/.env.example 'DATABASE_URL="postgresql://UTILISATEUR:MOT_DE_PASSE@localhost/db"'
check "URL avec variable acceptée" 0 docker-compose.yml '      DATABASE_URL: "postgresql://${U}:${P}@db/app"'
check ".env.example avec vrai secret refusé" 1 .env.example "JWT_SECRET=$(repeat x 40)"
check ".env.example avec mot de passe refusé" 1 backend/.env.example "SEED_PASSWORD=$(repeat x 12)"
check ".env.example avec valeur générée accepté" 0 .env.example "JWT_SECRET=GENERE_PAR_MAKE_ENV"
check ".env.example avec valeur vide accepté" 0 .env.example "JWT_SECRET="

if [ "$failures" -ne 0 ]; then
  echo "$failures test(s) en échec."
  exit 1
fi
echo "Tous les tests du détecteur passent."
