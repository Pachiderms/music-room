all: install generate up

install:
	npm install

generate:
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