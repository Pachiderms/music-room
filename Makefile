COMPOSE = docker compose

all: install generate up

install:
	cd backend && npm install

generate:
	cd backend && npx prisma generate

migrate: up
	cd backend && npx prisma migrate dev --url=postgresql://root:password123@localhost:5432/musicroom?schema=public
	cd backend && npx prisma generate

up:
	docker compose up -d

down:
	docker compose down

logs:
	docker compose logs -f

clean:
	docker compose down

re: clean all

.PHONY: all install generate up down logs clean re