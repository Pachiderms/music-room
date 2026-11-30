#!/usr/bin/env bash
# Crée .env et backend/.env avec des secrets aléatoires, s'ils n'existent pas.
# N'écrase jamais un fichier existant. N'affiche jamais les valeurs.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

rand() { openssl rand -hex 24; }

if [ ! -f .env ]; then
  jwt=$(rand); pg=$(rand)
  sed -e "s/^POSTGRES_PASSWORD=.*/POSTGRES_PASSWORD=$pg/" \
      -e "s/^JWT_SECRET=.*/JWT_SECRET=$jwt/" .env.example > .env
  chmod 600 .env
  echo ".env créé (secrets générés)."
else
  echo ".env existe déjà : conservé."
  jwt=$(grep -E '^JWT_SECRET=' .env | cut -d= -f2- | tr -d "\r")
  pg=$(grep -E '^POSTGRES_PASSWORD=' .env | cut -d= -f2- | tr -d "\r")
fi

if [ ! -f backend/.env ]; then
  user=$(grep -E '^POSTGRES_USER=' .env | cut -d= -f2- | tr -d "\r")
  db=$(grep -E '^POSTGRES_DB=' .env | cut -d= -f2- | tr -d "\r")
  gid=$(grep -E '^GOOGLE_CLIENT_ID=' .env | cut -d= -f2- | tr -d "\r")
  sed -e "s|^DATABASE_URL=.*|DATABASE_URL=\"postgresql://$user:$pg@localhost:5432/$db?schema=public\"|" \
      -e "s|^JWT_SECRET=.*|JWT_SECRET=$jwt|" \
      -e "s|^GOOGLE_CLIENT_ID=.*|GOOGLE_CLIENT_ID=$gid|" \
      -e "s|^SEED_PASSWORD=.*|SEED_PASSWORD=$(rand)|" backend/.env.example > backend/.env
  chmod 600 backend/.env
  echo "backend/.env créé (secrets générés)."
else
  echo "backend/.env existe déjà : conservé."
fi

[ -f mobile/.env ] || { cp mobile/.env.example mobile/.env; echo "mobile/.env créé."; }
