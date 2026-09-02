COMPOSE = docker compose

all: install generate up

install-backend:
	cd backend && npm install

install-mobile:
	cd mobile && npm install

install-all:
	cd backend && npm install
	cd mobile && npm install

generate:
	cd backend && npx prisma generate

migrate: up
	cd backend && npx prisma migrate dev --url "postgresql://root:password123@localhost:5432/musicroom?schema=public" --name init
	cd backend && npx prisma generate

validate:
	cd backend && npx prisma validate

# Démarre la base de données uniquement
up:
	$(COMPOSE) up -d postgres

# Démarre la base ET build/lance le backend dans Docker
up-all:
	$(COMPOSE) up -d --build

# Mode développement local (base dans Docker + serveur Node hôte avec tsx watch)
dev: up
	cd backend && npm run dev

# Mode production local (compilation TS puis exécution Node hors Docker)
start: up
	cd backend && npm run build && npm start

# Exécution des tests automatisés
test: up
	cd backend && npm test

down:
	$(COMPOSE) down

# Logs de l'ensemble de la stack Docker (PostgreSQL + Backend)
logs:
	$(COMPOSE) logs -f

# Nettoyage complet (conteneurs + volumes anonymes)
clean:
	$(COMPOSE) down -v

re: clean all

.PHONY: all install generate migrate validate up up-all dev start test down logs clean re