COMPOSE = docker compose

# Lance tout le projet
all:
	$(COMPOSE) up -d postgres mailpit
	cd backend && npx prisma migrate deploy
	$(COMPOSE) up -d --build backend
	cd mobile && npm run web

# Première installation
install:
	cd backend && npm install
	cd mobile && npm install
	cd backend && npx prisma generate

# Quand schema.prisma change
migrate:
	$(COMPOSE) up -d postgres
	cd backend && npx prisma migrate dev

# Lance en mode dev
dev:
	$(COMPOSE) up -d postgres mailpit
	cd backend && npx prisma migrate dev
	cd backend && npx prisma db seed
	cd backend && npm run dev

# Tests backend
test:
	$(COMPOSE) up -d postgres
	cd backend && npx prisma migrate deploy
	cd backend && npm test

# Arrête Docker sans supprimer la DB
down:
	$(COMPOSE) down

clean:
	$(COMPOSE) down -v

# Nettoyage complet
fclean:
	$(COMPOSE) down -v --rmi local --remove-orphans
	rm -rf backend/node_modules
	rm -rf backend/dist
	rm -rf mobile/node_modules
	rm -rf mobile/.expo

# Repart complètement de zéro
re: fclean install all

.PHONY: all install migrate dev test down clean fclean re