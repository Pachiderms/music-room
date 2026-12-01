# Guide : travailler sur Music Room avec Claude Code

Ce guide explique comment utiliser Claude Code sur ce dépôt : règles, skills disponibles, tests, bonnes pratiques. Les règles de fond sont dans [`CLAUDE.md`](../CLAUDE.md) (lu automatiquement par Claude Code) ; l'état du projet et les décisions sont dans [`avancement.md`](avancement.md). En cas de désaccord, `CLAUDE.md` fait foi.

## 1. Démarrage rapide

```bash
make install   # dépendances, .env générés (secrets aléatoires), client Prisma
make dev       # PostgreSQL + Mailpit, migrations, seed, backend avec rechargement
```

- `make dev` **exécute le seed, qui efface des données** de la base de développement.
- Les `.env` sont créés par `scripts/init-env.sh` sans jamais écraser l'existant ni afficher de valeur. Ils ne sont **jamais commités**.
- Mailpit (e-mails de développement) : `http://localhost:8025`.
- Mot de passe du compte de seed : variable `SEED_PASSWORD` de `backend/.env` (à lire dans le fichier, pas à copier dans une conversation).

## 2. Règles que Claude Code applique

Elles viennent de `CLAUDE.md`. Vérifiez qu'elles sont respectées dans chaque session.

| Règle | En pratique |
| --- | --- |
| **Secrets** | Aucun `.env`, clé, `JWT_SECRET`, mot de passe, token ni certificat dans le dépôt, les logs, la doc, les commits ou les PR. Un secret commité est compromis : le révoquer |
| **Une étape = une branche = une PR** | Jamais de commit direct sur `main`. Avant chaque étape : `git checkout main && git pull`, puis lecture de `docs/avancement.md` |
| **Description de PR** | Toujours explicative : pourquoi, alternatives écartées, ce qui change, tests, limites |
| **Tests à chaque étape** | Fonctionnels, de sécurité, et de **mutation** (voir §4) |
| **`avancement.md`** | Mis à jour dans la **même PR** que le code |
| **CI verte avant merge** | Sinon, mêmes vérifications en local, dites-le dans la PR. Le **merge est fait par l'humain** |
| **Coût 0 €** | Aucun service payant ni offre pouvant facturer (donc pas de `--tunnel`/ngrok, pas d'EAS Build) |
| **Backend sans état local** | Plusieurs instances possibles (Socket.IO compris) ; concurrence gérée par la base |

### Usage de l'IA (chapitre II du sujet)
Les décisions restent à l'équipe et doivent pouvoir être **expliquées en soutenance**. Ce qui est généré par IA doit être identifié : ajoutez une ligne au tableau « Transparence sur l'usage de l'IA » de `avancement.md`, et **relisez** avant de merger (colonne « Relecture humaine »). Ne mergez pas ce que vous ne pouvez pas expliquer.

## 3. Skills disponibles

Les skills du projet sont dans `.claude/skills/<nom>/SKILL.md`, versionnés avec le code. Claude Code les propose quand la demande correspond à leur description ; vous pouvez aussi les invoquer avec `/<nom>`.

| Skill | Quand l'utiliser | Ce qu'il fait |
| --- | --- | --- |
| `expo-go-test` | « tester avec Expo Go », « lancer l'app sur mon téléphone », une erreur dans Expo Go | Met à jour `main`, crée les `.env`, détecte l'IP LAN, lance base, backend et Metro, lance `scripts/expo-go-check.sh`, guide l'utilisateur et contient un tableau de dépannage |
| `expo-go-stop` *(PR #25, à merger)* | « j'ai fini de tester », « libère les ports », « nettoie » | Arrête Metro et le backend par PID, `docker compose down`, vérifie les ports ; `--clean` remet `mobile/.env` par défaut |

Les scripts derrière les skills s'utilisent aussi seuls :

```bash
scripts/expo-go-check.sh [ip]                 # diagnostic lecture seule (code de sortie 0 ou 1)
scripts/expo-go-stop.sh [--dry-run] [--clean] # arrêt et nettoyage (après le merge de la PR #25)
```

`/plan` met Claude Code en mode plan : il explore et propose un plan sans rien modifier, jusqu'à votre approbation. Utile avant une étape qui touche plusieurs couches.

### Créer un nouveau skill
1. Créez `.claude/skills/<nom>/SKILL.md` avec un en-tête `name` et `description` (la description décide du déclenchement : mots que l'utilisateur dira, symptômes).
2. Mettez les contrôles déterministes dans un **script testable** (`scripts/`), pas dans le texte.
3. Séparez ce que Claude lance de ce que **l'utilisateur** doit faire (droits administrateur, téléphone).
4. Passez par une PR comme le reste, avec une ligne dans « Transparence sur l'usage de l'IA ».

## 4. Lancer les tests

| Quoi | Commande | Remarques |
| --- | --- | --- |
| Backend (build + tests) | `cd backend && npm run build && npm test` | 13 fichiers dans `backend/test/`, exécutés en série (`--test-concurrency=1`) |
| Backend via le Makefile | `make test` | **Efface la base désignée par `backend/.env`** |
| Mobile : typage | `cd mobile && npx tsc --noEmit` | |
| Mobile : tests | `cd mobile && npm test` | Logique pure uniquement (sans React Native), dans `mobile/src/*.test.ts` |
| Détecteur de secrets | `bash scripts/check-secrets.sh` | Et `bash scripts/test-check-secrets.sh` pour tester le détecteur lui-même |
| Dépendances | `npm audit` (dans `backend/` et `mobile/`) | **Bloquant** dans la CI : un nouvel avis peut la faire échouer sans changement de code |
| Dérive du schéma | `cd backend && npx prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` | Échoue s'il manque une migration |
| Image Docker | `docker compose build backend` | |

### Tester sans effacer votre base de développement
Les tests backend vident la base de `backend/.env`. Pour garder vos données, utilisez une base jetable :

1. Lancez un PostgreSQL 16 temporaire sur un autre port (`docker run --rm -d -p 5544:5432 …`, mot de passe aléatoire généré par `openssl rand -hex 12`).
2. Dans un `.env` de test (jamais commité), pointez `DATABASE_URL` vers ce port.
3. `npx prisma migrate deploy`, puis `npm test`, puis arrêtez le conteneur.

### La CI
`.github/workflows/ci.yml` : détection de secrets, backend (migrations sur base vide, dérive du schéma, build, tests avec couverture, audit), mobile (typage et tests), build de l'image Docker. Si les jobs ne démarrent pas (quota ou compte bloqué), lancez les mêmes vérifications en local et indiquez-le dans la PR.

### Tests de mutation (obligatoires à chaque étape)
Principe : casser volontairement le code, vérifier qu'**un test échoue**, puis restaurer.

1. Sauvegardez le fichier (`cp` hors du dépôt ou `git stash`).
2. Introduisez **une** casse ciblée (retirer un contrôle de permission, inverser une condition, supprimer une contrainte).
3. Lancez les tests : au moins un doit échouer. Sinon, il manque un test : ajoutez-le.
4. Restaurez et relancez tout.
5. Notez dans la PR chaque mutation et le test qui l'a détectée. **Ne commitez jamais une mutation** (vérifiez `git diff` avant le commit).

## 5. Déroulé d'une étape

1. `git checkout main && git pull`, lire `docs/avancement.md`.
2. (Étape complexe) `/plan`, validation du plan.
3. Branche : `git checkout -b feat/<sujet>` (ou `fix/`, `docs/`).
4. Code + tests fonctionnels + tests de sécurité.
5. Mutations (§4).
6. `docs/avancement.md` : section datée (pourquoi, alternatives écartées, limites, tests, mutations) et ligne de transparence IA.
7. Avant le commit : `bash scripts/check-secrets.sh` et relecture de `git diff --cached`.
8. Commit, push, PR avec description explicative.
9. CI verte (ou vérifications locales documentées), puis **merge par l'humain**.

## 6. Bonnes pratiques avec Claude Code

- **Donnez le contexte utile** : l'issue, la capture d'écran, le message d'erreur exact. Précisez ce que vous ne voulez pas (par exemple « ne touche pas à la base »).
- **Confirmez les actions irréversibles** : `make clean`, `make fclean`, `make dev` (seed), suppression de branches distantes, push forcé, migration qui supprime des lignes. Claude Code doit demander avant.
- **Relisez avant de merger** : `git diff`, les tests ajoutés, les mutations. Un test qui ne peut pas échouer ne protège rien.
- **Ne collez jamais de secret** dans une conversation (mot de passe, token, contenu d'un `.env`). Si cela arrive, considérez-le comme compromis.
- **Une tâche = une branche** : ne mélangez pas un correctif et une fonctionnalité dans la même PR. Si une PR en bloque une autre, rebasez ou mergez `main` dedans.
- **Processus longs** (Metro, backend) : lancez-les en tâche de fond et arrêtez-les par identifiant ou par PID. Évitez `pkill -f <motif>` : le motif peut correspondre au shell de Claude Code et le tuer.
- **Metro sans `CI=1`** : ce mode désactive le rechargement à chaud.
- **Logique métier côté serveur** : les permissions et validations vivent dans `backend/src/services` et à l'entrée des routes et événements Socket.IO, jamais seulement dans le mobile.
- **Tout changement de schéma** passe par une migration Prisma versionnée (`make migrate`).
- **Soyez précis dans les messages de commit** (`fix(#10): …`, `feat(mobile): …`) ; les détails vont dans la PR et `avancement.md`.

## 7. Pièges déjà rencontrés

| Piège | Cause | Parade |
| --- | --- | --- |
| `P1000` (authentification refusée) au premier lancement | Un volume PostgreSQL existe avec un autre mot de passe que le `.env` généré | Retrouver l'ancien mot de passe, ou `make clean` (efface la base) |
| `Failed to download remote update` dans Expo Go | Sous WSL « mirrored », le pare-feu Hyper-V bloque l'entrée | Règle limitée aux ports 8081 et 3000 (voir le skill `expo-go-test`). Éviter `DefaultInboundAction Allow` |
| `Failed to get NitroModules` | Le module Google natif est absent d'Expo Go | Chargé via `loadOptional` ; pour Google Sign-In : `make android-build` |
| Diff énorme sur un fichier modifié | Fins de ligne CRLF converties en LF par un script ou un éditeur (le `Makefile` et `GoogleLoginButton.native.tsx` sont en CRLF) | Vérifier `file <fichier>` avant et après, conserver les fins de ligne |
| CI rouge sans changement de code | Nouvel avis `npm audit` | `npm audit fix` dans une PR dédiée, sans masquer l'alerte |
| Un test passe alors que le code est cassé | Test trop permissif | Mutation (§4) |
| Processus `tsx watch` orphelin | Le wrapper survit à l'arrêt du backend | `scripts/expo-go-stop.sh` |

## 8. Où trouver quoi

| Besoin | Fichier |
| --- | --- |
| Règles du projet | `CLAUDE.md` |
| État, décisions, journal, usage de l'IA | `docs/avancement.md` |
| Commandes | `Makefile` |
| CI | `.github/workflows/ci.yml` |
| Scripts (`.env`, secrets, Expo Go) | `scripts/` |
| Skills | `.claude/skills/` |
| Tests backend | `backend/test/` |
| Tests mobile | `mobile/src/*.test.ts` |
