# Vérifications de bout en bout (navigateur)

Scripts [Playwright](https://playwright.dev) qui pilotent la version **web** de l'application (Chromium, 390 × 844). Ils ne remplacent pas un essai sur téléphone : voir `docs/avancement.md` pour ce qui est vérifié ou non sur appareil. Playwright n'est **pas** une dépendance du projet : `npm i -g playwright` puis `NODE_PATH=$(npm root -g)`.

| Script | Contre quoi | Ce que ça prouve |
| --- | --- | --- |
| `real-backend.js` | le **vrai back-end** (port 3000) | réglage d'adresse, validation e-mail, création, temps réel, écrans « UNAVAILABLE » |
| `mock-backend.js` | `mock-server.js`, un **serveur simulé** (port 3100) qui implémente les routes *proposées* de `docs/frontend-backend-contracts.md` et sert de vrais fichiers audio | lecteur audio réel et fonctions à drapeau. **Ne valide pas le back-end** : ces routes n'existent pas. |

## Lancer

Un dossier de travail temporaire (`WORK` ci-dessous) reçoit le courrier capturé et les captures d'écran.

```bash
WORK=$(mktemp -d)
cd mobile

# 1. vrai back-end : base PostgreSQL + `make dev` ou équivalent sur le port 3000,
#    SMTP_PORT=1025 dans backend/.env ; un récepteur SMTP minimal capture le lien de validation
python3 -I e2e/smtp_sink.py 1025 "$WORK/mail.txt" &
EXPO_PUBLIC_API_URL=http://localhost:3000 npx expo export --clear --platform web --output-dir "$WORK/web"
node e2e/serve.js "$WORK/web" 8081 &      # 8081 est l'origine autorisée par CORS_ORIGINS du back-end
mkdir -p "$WORK/shots"
NODE_PATH=$(npm root -g) node e2e/real-backend.js "$WORK"
```

```bash
# 2. serveur simulé : aucune base de données
node e2e/mock-server.js 3100 &
EXPO_PUBLIC_API_URL=http://localhost:3100 EXPO_PUBLIC_FEATURES=reorder,discovery,profile,friends,events,googleLink \
  npx expo export --clear --platform web --output-dir "$WORK/web-mock"
node e2e/serve.js "$WORK/web-mock" 8082 &
mkdir -p "$WORK/shots-mock"
NODE_PATH=$(npm root -g) node e2e/mock-backend.js "$WORK"
```

`--clear` est nécessaire quand l'adresse ou les drapeaux changent : Metro met en cache les valeurs `EXPO_PUBLIC_*` déjà intégrées au code. Le script `real-backend.js` crée un compte jetable à chaque exécution : à lancer sur une base de test seulement.
