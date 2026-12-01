COMPOSE = docker compose

# Lance tout le projet
all: env
	$(COMPOSE) up -d postgres mailpit
	cd backend && npx prisma migrate deploy
	$(COMPOSE) up -d --build backend
	cd mobile && npm run web

# Crée les .env avec des secrets générés (sans écraser l'existant)
env:
	bash scripts/init-env.sh

# Première installation
install: env
	cd backend && npm install
	cd mobile && npm install
	cd backend && npx prisma generate

# Quand schema.prisma change
migrate: env
	$(COMPOSE) up -d postgres
	cd backend && npx prisma migrate dev

# Lance en mode dev
dev: env
	$(COMPOSE) up -d postgres mailpit
	cd backend && npx prisma migrate dev
	cd backend && npx prisma db seed
	cd backend && npm run dev

# Tests backend
test: env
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

# Build de développement Android (APK debug, arm64) : module Google natif inclus.
# Prérequis : JDK 17 et SDK Android (ANDROID_HOME), voir docs/avancement.md.
android-build: env
	@test -n "$$ANDROID_HOME" || { echo "ANDROID_HOME non défini"; exit 1; }
	cd mobile && npx expo prebuild --platform android --no-install
	echo "sdk.dir=$$ANDROID_HOME" > mobile/android/local.properties
	cd mobile/android && ./gradlew assembleDebug -PreactNativeArchitectures=arm64-v8a
	@echo "APK : mobile/android/app/build/outputs/apk/debug/app-debug.apk"

# Metro pour le build de développement (adresse LAN : REACT_NATIVE_PACKAGER_HOSTNAME=<ip>)
dev-client:
	cd mobile && npx expo start --dev-client

.PHONY: env all install migrate dev test down clean fclean re android-build dev-client