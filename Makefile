COMPOSE = docker compose

all: install generate up

install:
	cd backend && npm install

generate:
	cd backend && npx prisma generate

migrate: up
	cd backend && npx prisma migrate dev
	cd backend && npx prisma generate

validate:
	cd backend && npx prisma validate

up:
	docker compose up -d


# Lance le serveur en mode développement (avec tsx watch)
dev: up
	cd backend && npm run dev

# Lance le serveur en mode production (build TS puis Node)
start: up
	cd backend && npm run build && npm start


test: up
	cd backend && npm test

down:
	docker compose down

logs:
	docker compose logs -f

clean:
	docker compose down

re: clean all

.PHONY: all install generate migrate validate up dev start test down logs clean re