# CLAUDE.md : Music Room

Application mobile collaborative autour de la musique (projet 42, sujet « Music Room » v6).
État d'avancement, écarts avec le sujet et décisions : [`docs/avancement.md`](docs/avancement.md).

## Sécurité des secrets (règle absolue)

**Le `.env` et les secrets ne doivent jamais être commités ni visibles dans le dépôt.**
Le sujet est explicite : des identifiants stockés publiquement entraînent l'échec du projet.

- Concerne les `.env`, clés d'API, `JWT_SECRET`, mots de passe (base de données comprise), tokens, certificats et clés privées.
- « Visible dans le dépôt » couvre aussi le code, `docker-compose.yml`, le `Makefile`, la CI, les tests, les logs, la documentation, les dumps de code, les messages de commit et les descriptions de PR.
- Les valeurs réelles vivent uniquement dans des `.env` locaux ignorés par git, ou dans les secrets GitHub Actions pour la CI.
- Les fichiers `.env.example` sont versionnés avec des valeurs factices seulement.
- Avant chaque commit : relire `git diff --cached` et vérifier qu'aucun secret n'y figure.
- Un secret commité est considéré comme compromis : le révoquer et le remplacer, puis signaler l'incident. Le supprimer dans un commit suivant ne suffit pas.
- Ne jamais renvoyer de secret ou de hash de mot de passe dans une réponse d'API ou un log.

Des écarts à cette règle existent déjà dans le dépôt : voir `docs/avancement.md`.

## Méthode de travail

1. **Avant chaque étape** : `git checkout main && git pull`, puis lire `docs/avancement.md`.
2. **Une étape = une branche + une pull request vers `main`.** Aucun commit direct sur `main`.
3. **Expliquer l'étape** dans la PR : pourquoi ce choix (et les alternatives écartées), ce qui change. **Toute PR a toujours une description explicative**, jamais vide ni réduite au titre.
4. **Tester l'étape** :
   - tests fonctionnels ;
   - tests de sécurité ;
   - tests de mutation : casser volontairement le code, vérifier que les tests échouent, puis restaurer. Noter dans la PR la mutation et le test qui l'a détectée. Ne jamais commiter une mutation.
5. **Mettre à jour `docs/avancement.md`** à la fin de l'étape, **dans la même PR** que le code.
6. **Avant tout merge, les tests CI doivent passer**, sauf mention contraire explicite de l'utilisateur. Si la CI n'existe pas ou si ses tests échouent (y compris quand les jobs ne démarrent pas, par exemple compte GitHub bloqué), **lancer les mêmes vérifications en local**, le dire dans la PR et y fournir les résultats.

## Contraintes

- **Coût maximal : 0 €.** Aucun service, API, hébergement ou outil payant, ni offre gratuite pouvant facturer un dépassement sans plafond bloquant. Vérifier les conditions actuelles avant d'adopter un service.
- **Architecture scalable** : backend sans état local (prévoir plusieurs instances, y compris pour Socket.IO), accès concurrents gérés par la base (transactions, contraintes), requêtes paginées et indexées.
- Aucune bibliothèque tierce commitée : tout s'installe depuis un clone via le `Makefile`.
- Le SDK choisi ne doit pas faire le travail à la place du projet.
- Usage de l'IA (chapitre II du sujet) : les décisions restent à l'équipe, doivent pouvoir être expliquées en soutenance, et ce qui est généré par IA doit être identifié clairement.

## Exigences du sujet à garder en tête

- Le back-end est la référence ; le mobile n'est qu'une « télécommande », avec une adresse de back-end configurable.
- Au moins 2 services sur 3 : Music Track Vote, Music Control Delegation, Music Playlist Editor.
- Gestion de la concurrence (votes, déplacements de morceaux).
- API documentée (méthodes, entrées, sorties).
- Protection contre les comportements malveillants (force brute, vol de session) ; chaque utilisateur n'accède qu'à ses données.
- Toute action mobile génère un log serveur (plateforme, appareil, version de l'application).
- Charge mesurée et justifiée, avec les caractéristiques du serveur.
- Tests propres à chaque couche.
- Les bonus ne sont évalués que si la partie obligatoire est parfaite.

## Stack et structure

- `backend/` : Node.js 22, TypeScript, Express 5, Socket.IO, Prisma 7 (`@prisma/adapter-pg`), PostgreSQL 16.
  - `src/routes` → `src/controllers` → `src/services` → Prisma.
  - Configuration Prisma : `backend/prisma7.config.ts`.
- `mobile/` : React Native, Expo, TypeScript (Android, iOS, web).
- `docker-compose.yml` : PostgreSQL, backend, Mailpit (e-mails de développement).

## Commandes

| Commande | Effet |
| --- | --- |
| `make install` | Installe les dépendances et génère le client Prisma. |
| `make dev` | PostgreSQL + Mailpit, migrations, **seed (efface des données)**, backend avec rechargement. |
| `make all` | Backend dans Docker et client web. |
| `make migrate` | Nouvelle migration de développement. |
| `make test` | Tests backend. **Efface la base désignée par `backend/.env`.** |
| `make down` | Arrête les conteneurs. |
| `make clean` | Arrête les conteneurs et **supprime les volumes (base comprise)**. |
| `make fclean` | Supprime conteneurs, volumes, images locales et dépendances. |

Vérifications : `cd backend && npm run build && npm test` ; `cd mobile && npx tsc --noEmit`.

## Conventions

- Logique métier et contrôle des permissions dans les services backend, jamais seulement côté client.
- Toute entrée utilisateur (REST et Socket.IO) est validée côté serveur.
- Tout changement de schéma passe par une migration Prisma versionnée.
