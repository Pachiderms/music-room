# Avancement : Music Room

Dernière mise à jour : 2026-12-03 (frontend Concept G sur la branche `frontend/design`). Base : `main` au commit `8e9ab4f` ou ultérieur (historique réécrit). Le code applicatif analysé est celui de `8363012`.

Sources : `README.md`, sujet « Music Room » v6, lecture du code. Les constats viennent d'une lecture statique, sauf mention d'une vérification exécutée.

Légende : ✅ présent · 🟡 partiel · ❌ absent

## Vérifications exécutées (2026-11-30)

| Vérification | Résultat |
| --- | --- |
| `npm run build` (backend) | ✅ |
| `npm test` (backend) | ✅ 146 tests, 146 réussis (correctif issue #10) |
| `npx tsc --noEmit` (mobile) | ✅ |
| `npm audit` (backend et mobile) | ✅ 0 vulnérabilité (étape 2 ; avant : 10 côté backend dont 1 critique, 19 côté mobile) |

Conditions : Node 22, PostgreSQL 16 local. Les binaires Prisma n'étant pas téléchargeables dans cet environnement, les migrations SQL ont été appliquées avec `psql` : `prisma migrate deploy` n'a pas été vérifié.

Non vérifié : build Docker, lancement de l'application, parcours Android / iOS / web, envoi d'e-mails, Google Sign-In, appels Deezer réels.

## Conformité au sujet

### Utilisateur (V.1)

| Exigence | État | Détail |
| --- | --- | --- |
| Compte e-mail / mot de passe | 🟡 | Fonctionne ; aucune règle sur le format de l'e-mail ni la longueur du mot de passe à l'inscription (8 caractères exigés au reset seulement). |
| Compte via Google ou Facebook | 🟡 | Google sur mobile natif ; le bouton web ne rend rien. |
| Lier un compte social à un compte existant | ❌ | Le serveur répond « Google account must be linked first » sans route de liaison. |
| Validation de l'e-mail | 🟡 | Présente ; lien codé en dur sur `localhost:3000`. |
| Mot de passe oublié | 🟡 | Présent ; lien codé en dur sur `localhost:8081`. |
| Profil : public, amis, privé, préférences musicales | ❌ | Seuls `name` et `location` existent ; pas de notion d'ami. |

### Services (V.2) : au moins 2 sur 3

**Music Playlist Editor**

| Exigence | État | Détail |
| --- | --- | --- |
| Édition temps réel | 🟡 | Ajout et suppression diffusés par Socket.IO. |
| Déplacer des morceaux | ❌ | Aucune route de déplacement : l'ordre ne change que par les votes. Interface mobile prête (drapeau `reorder`), contrat proposé : `docs/frontend-backend-contracts.md` §2. |
| Visibilité publique / privée | ✅ | Playlist privée réservée au propriétaire et aux membres. |
| Licence d'édition réservée aux invités | 🟡 | Une playlist publique est modifiable par tout non-membre ; pas de réglage pour la restreindre. |
| Trouver les playlists publiques ou partagées | ❌ | La liste ne renvoie que les playlists possédées. |
| Concurrence | 🟡 | Doublon de morceau impossible, même sous ajouts simultanés (issue #10) ; reste : position calculée hors transaction à l'ajout (deux ajouts simultanés de morceaux différents peuvent obtenir la même position) et pas de renumérotation à la suppression. |

**Music Track Vote**

| Exigence | État | Détail |
| --- | --- | --- |
| Proposer et voter, réordonnancement | 🟡 | Votes sur les morceaux d'une playlist, un vote par utilisateur et par playlist ; pas d'entité « événement » ni de lecture en cours. |
| Visibilité publique / privée | 🟡 | Héritée de la playlist ; pas de découverte des événements. |
| Licence « invités seulement » | 🟡 | Rôles `VOTER` / `COLLABORATOR`, mais tout le monde vote sur une playlist publique. |
| Licence lieu + plage horaire | ❌ | |
| Concurrence | 🟡 | Transaction et contraintes uniques, 2 tests ; isolation par défaut, risque de positions incohérentes entre votes simultanés (non reproduit). |

**Music Control Delegation** : ❌ aucun code (appareils, licences par appareil, délégation à des amis).

### Exigences transverses

| Exigence | État | Détail |
| --- | --- | --- |
| Back-end source de vérité (V.3) | 🟡 | Les modifications passent par l'API ; les métadonnées des morceaux sont reprises du client sans contrôle. |
| Documentation de l'API (V.4) | ❌ | Pas de Swagger / OpenAPI ; choix REST + JSON à justifier. |
| Adresse du back-end configurable (V.5) | ✅ | Écran Settings du mobile (avant et après connexion) ; `EXPO_PUBLIC_API_URL` reste la valeur par défaut. Testé en navigateur contre le vrai back-end ; non testé sur appareil réel. |
| Authentification sociale mobile (V.5) | 🟡 | Google natif ; non vérifiée sur appareil. |
| Protection des données (V.6) | ✅ | JWT vérifié (HS256) et session révocable, rôles contrôlés dans les services, validation de toutes les entrées REST et Socket.IO, aucune fuite de hash ni de détail interne. Tests à l'appui (étape 3). |
| Force brute, vol de session (V.6) | 🟡 | Limitation de débit partagée entre instances (en base), révocation des jetons à la déconnexion et au reset. Le mobile appelle la déconnexion (étape 3 bis). Reste : pas de refresh token. |
| Logs des actions mobiles (V.6) | ✅ | Chaque requête REST et chaque événement Socket.IO produit une ligne JSON avec plateforme, appareil, version, utilisateur, route, statut et durée (étape 4). Non vérifié sur appareil réel. |
| Montée en charge (V.7) | ❌ | Aucune mesure. |
| Tests par couche, CI (V.8) | 🟡 | Tests de services, de modèles, de l'API HTTP, du middleware JWT, de Socket.IO, du journal ; mobile : session, identification du client, client HTTP, routes, événements temps réel, permissions (52 tests ; aucun test d'écran) ; CI écrite à l'étape 1, pas encore exécutée sur GitHub. |
| Secrets hors du dépôt (V.8) | 🟡 | Voir ci-dessous. |
| Installation depuis un clone (IV.1) | 🟡 | `Makefile` présent ; non rejoué de bout en bout. |

## Problèmes connus

### Secrets et dépôt (priorité haute)

- **Incident à clore** : le mot de passe PostgreSQL de développement (`docker-compose.yml`, `.env.example`) et le mot de passe du seed ont été commités, et restent dans l'historique. Ils sont remplacés depuis l'étape 2 (secrets générés par `make env`, seed lu dans `backend/.env`), mais **les anciennes valeurs sont à considérer comme compromises** : ne jamais les réutiliser, et recréer toute base qui les utilisait (`make clean`).
- Un ancien `backend/.env` (seule variable relevée : `DATABASE_URL`, valeur de développement) a été retiré de l'historique des branches à l'étape 1 bis. GitHub peut encore servir les anciens commits (voir cette étape).
- `project_dump.txt` a été retiré du suivi à l'étape 2 et est ignoré par git (l'ancien fichier reste dans l'historique ; aucun secret n'y a été relevé).
- `app.json` contient un identifiant client OAuth Google (schéma d'URL iOS). Ce type d'identifiant est embarqué dans l'application et n'est pas un secret, mais à pouvoir justifier en soutenance.

### Sécurité de l'API

- JWT d'une heure stocké dans `AsyncStorage` côté mobile (pas de refresh token). Le bouton « Déconnexion » révoque la session côté serveur (étape 3 bis) ; un jeton expiré ou révoqué (réponse 401) ramène désormais à l'écran de connexion (frontend Concept G).
- Les métadonnées des morceaux sont validées en forme (type, longueur, URL http(s)) mais reprises du client sans comparaison avec Deezer.
- Limitation de débit à fenêtre fixe : une rafale à cheval sur deux fenêtres peut atteindre le double de la limite. Pas de verrouillage de compte après N échecs (volontaire : il permettrait de bloquer un tiers).
- `TRUST_PROXY` doit être réglé selon l'hébergement : trop haut, l'adresse IP est falsifiable et la limitation contournable.
- Le délai de réponse de `/login` est égalisé entre compte connu et inconnu (comparaison bcrypt factice) ; non mesuré.

### Fonctionnel et qualité

- La suppression d'un morceau retire toutes ses occurrences dans la playlist (désormais au plus une).
- Deux routes de création de playlist (`/api/playlists` et `/api/users/playlists`).
- Les tests et le seed effacent la base de développement.
- Le `README.md` est en retard : « Prochaine étape » liste les permissions déjà livrées (PR #8), et `make clean` y est décrit sans la suppression des volumes.

## Feuille de route proposée (à valider)

| # | Étape | Contenu |
| --- | --- | --- |
| 0 ✅ | Documentation de travail | `CLAUDE.md`, `docs/avancement.md` |
| 1 ✅ | CI (PR #12 mergée, non exécutée sur GitHub : quota épuisé) | GitHub Actions : build, tests avec PostgreSQL, typage mobile, détection de secrets |
| 1 bis ✅ | Nettoyage de l'historique | Retrait de `node_modules`, du client généré et de l'ancien `.env` |
| 2 🟡 | Secrets et hygiène | Fait : secrets hors du dépôt, seed, `project_dump.txt`, dépendances, tests manquants. Reste : base de test dédiée |
| 3 ✅ | Durcissement de l'API | Validation, fuites, limitation de débit, sessions, CORS (PR #17) |
| 3 bis ✅ | Déconnexion mobile | Le bouton révoque la session côté serveur ; premiers tests mobiles |
| 4 ✅ | Logs | Plateforme, appareil, version sur chaque action (étape 4) |
| 5 | Documentation API | OpenAPI / Swagger |
| 6 | Playlist Editor | Déplacement, concurrence, licences, découverte |
| 7 | Track Vote | Événements, licences (invités, lieu et horaire), concurrence |
| 8 | Comptes | Liaison sociale, profil, amis, préférences, liens d'e-mail configurables |
| 9 🟡 | Mobile | Fait (branche `frontend/design`) : direction artistique G, auth, bibliothèque, Room, votes, membres, Player, mini-lecteur, Cinema Mode. Reste : audio, adresse du back-end configurable, déplacement de morceaux, découverte, profil. Voir « Frontend Concept G » |
| 10 | Montée en charge | Tests de charge, plusieurs instances, rapport |
| 11 | Control Delegation | Optionnel pour le minimum « 2 sur 3 » |

## Décisions

### Prises

| Date | Décision | Raison |
| --- | --- | --- |
| 2026-11-30 | Une étape = une branche + une PR vers `main`, `avancement.md` mis à jour dans la même PR | Méthode demandée |
| 2026-11-30 | Tests fonctionnels, de sécurité et de mutation à chaque étape ; CI verte avant merge sauf mention contraire | Méthode demandée |
| 2026-11-30 | Coût maximal de 0 € et architecture scalable | Contraintes du projet |
| 2026-11-30 | `.env` et secrets jamais commités ni visibles dans le dépôt | Sécurité, exigence du sujet |
| 2026-11-30 | CI sur GitHub Actions, avec les mêmes commandes qu'en local | Intégrée au dépôt, sans service supplémentaire |
| 2026-11-30 | Détection de secrets par un script du dépôt (`scripts/check-secrets.sh`) | Aucune dépendance, 0 €, testable. Moins complet qu'un outil dédié (gitleaks), qui reste une option |
| 2026-11-30 | `npm audit` informatif dans la CI | Il échouerait aujourd'hui ; à rendre bloquant à l'étape 2 |
| 2026-11-30 | Quota GitHub Actions épuisé : tests lancés en local (WSL et Docker) avant chaque merge | Coût de 0 € |
| 2026-11-30 | Historique réécrit et poussé de force, y compris sur `main` | Exception validée à la règle « pas de commit direct » : clone trop lourd |

Choix déjà en place dans le code (justification à rédiger pour la soutenance) : Node.js / TypeScript / Express, PostgreSQL / Prisma, Socket.IO, React Native / Expo, API REST en JSON, Deezer, Mailpit en développement.

### À trancher

- Quels services livrer ? Proposition : Playlist Editor et Track Vote, déjà entamés.
- Plateforme mobile de référence : le sujet n'en exige qu'une. Android évite les frais d'un compte développeur Apple pour la distribution.
- Hébergement à 0 € (machine locale ou offre gratuite), à choisir avant les tests de charge.
- Socket.IO sur plusieurs instances : adaptateur (par exemple Redis auto-hébergé).
- Demander ou non au support GitHub de purger les anciens commits encore accessibles.
- Protection de `main` : sur un compte GitHub gratuit, la protection de branche n'est pas disponible pour les dépôts privés (à vérifier dans les réglages). À défaut, la règle repose sur la discipline.
- CI : surveiller le quota de minutes GitHub Actions des dépôts privés et laisser la limite de dépense à 0.

## Transparence sur l'usage de l'IA

| Date | Contenu | Outil | Relecture humaine |
| --- | --- | --- | --- |
| 2026-11-30 | Rédaction de `CLAUDE.md` et de ce document | Claude | PR #11 mergée |
| 2026-11-30 | CI, détecteur de secrets et ses tests | Claude | PR #12 mergée |
| 2026-11-30 | Réécriture de l'historique | Claude | Validée avant le push forcé |
| 2026-11-30 | CI : contrôle de dérive du schéma, build Docker, couverture | Claude | PR #14 mergée |
| 2026-11-30 | Étape 2 : secrets, dépendances, 44 tests, détecteur renforcé | Claude | PR #16 mergée |
| 2026-11-30 | Étape 3 : durcissement de l'API (validation, débit, sessions, CORS) | Claude | PR #17 mergée |
| 2026-11-30 | Étape 3 bis : déconnexion mobile | Claude | PR #18 mergée (dans #17) |
| 2026-11-30 | Étape 4 : journal des actions (plateforme, appareil, version) | Claude | PR #19 mergée (dans #17) |
| 2026-11-30 | Correctif issue #10 : doublons de morceaux | Claude | À faire |
| 2026-12-01 | Skills et scripts Expo Go (`expo-go-test`, `expo-go-stop`), guide `docs/guide.md` | Claude | PR #24 mergée ; #25 et le guide à relire |
| 2026-12-03 | Frontend Concept G : design system, écrans, client API, temps réel, tests | Claude | À relire (branche `frontend/design`, non poussée) |

## Journal des étapes

### Étape 0 : documentation de travail (2026-11-30)

- **Pourquoi** : fixer la méthode, les contraintes et l'état réel du projet avant de développer.
- **Ce qui change** : ajout de `CLAUDE.md` et `docs/avancement.md` ; aucun code modifié.
- **Tests** : vérifications ci-dessus sur le code existant. Pas de test de mutation (documentation seule). Pas de CI à ce jour.

### Étape 1 : intégration continue (2026-11-30)

**Pourquoi** : la méthode exige des tests verts avant tout merge, et rien ne les lançait automatiquement.

**Ce qui change** (aucun code applicatif modifié) :

- `.github/workflows/ci.yml`, déclenché sur les PR vers `main` et les pushes sur `main`, avec trois jobs :
  - *Détection de secrets* : tests du détecteur, puis analyse des fichiers suivis ;
  - *Backend* : PostgreSQL 16 jetable, `npm ci`, `prisma generate`, `prisma migrate deploy` sur base vide, build, tests, audit informatif ;
  - *Mobile* : `npm ci`, `tsc --noEmit`.
- Sécurité du workflow : droits en lecture seule, actions figées par SHA, jeton git non conservé, aucun secret dans le dépôt (`JWT_SECRET` généré à chaque exécution, base sans mot de passe limitée au job).
- Coût : minutes incluses dans le compte GitHub ; exécutions obsolètes annulées et durée des jobs plafonnée. Laisser la limite de dépense à 0.

**Limites** :

- Le détecteur reconnaît les fichiers sensibles et des formats de clés connus. Il **ne détecte pas** les mots de passe en clair de `docker-compose.yml`, `.env.example` et du seed, et n'analyse pas l'historique git.
- Le build Docker, le lint, l'application mobile en fonctionnement et l'API HTTP ne sont pas vérifiés.

**Tests en local** :

- Fonctionnels : 21/21 tests backend, typage mobile correct.
- Sécurité : 14 cas pour le détecteur (fichiers interdits, formats de clés, valeur jamais affichée) ; dépôt actuel sans détection.
- Mutation du détecteur : 11 mutations, 11 détectées.
- Mutation de l'application (tableau ci-dessous) : 12 mutations, 6 détectées, **6 survivantes**. Chaque mutation a été annulée ensuite.

| Mutation | Détectée par |
| --- | --- |
| Playlist privée visible par tous | tests |
| `VOTER` autorisé à modifier | tests |
| Vote autorisé à tous | tests |
| Classement par votes inversé | tests |
| Doublons de morceaux autorisés | build et tests |
| Erreur de type backend | build |
| Ancien vote non retiré lors d'un changement de vote | ✅ `vote_integrity.ts` (étape 2) |
| JWT REST décodé sans vérification de signature | ✅ `auth_middleware.ts` (étape 2) |
| Room Socket.IO supplémentaire rejointe indûment | ✅ `socket_auth.ts` (étape 2) |
| Gestion des membres ouverte aux non-propriétaires | ✅ `playlist_members.ts` (étape 2) |
| Reset de mot de passe avec token expiré | ✅ `user_tokens.ts` (étape 2) |
| Contrainte unique `(itemId, userId)` supprimée en base | ✅ `vote_integrity.ts` (étape 2, test du catalogue `pg_indexes`) |

Une erreur de type volontaire côté mobile est aussi détectée par `tsc`.

**À faire** : écrire les tests qui tuent les mutations survivantes, en priorité JWT, membres, reset de mot de passe et Socket.IO (au plus tard à l'étape 3).

**Résultat sur GitHub (PR #12)** : ❌ les trois jobs ne démarrent pas. GitHub indique un paiement du compte en échec ou une limite de dépense à augmenter. Aucune étape n'a été exécutée : **le workflow n'est donc pas encore validé sur GitHub**.

Pistes compatibles avec le coût de 0 € (à trancher) : vérifier *Billing & plans* (paiement en échec, quota mensuel épuisé) sans relever la limite de dépense ; utiliser un runner auto-hébergé (Linux avec Docker pour le service PostgreSQL) ; rendre le dépôt public, seulement après traitement des secrets et de l'historique.

### Étape 1 bis : nettoyage de l'historique (2026-11-30)

**Pourquoi** : `backend/node_modules` avait été commité puis retiré ; il représentait environ 97 % des 83 Mo de contenu à cloner.

**Ce qui change** : `git filter-repo` a retiré `backend/node_modules`, `backend/generated` et `backend/.env` des branches `main`, `ci/github-actions` et `docs/claude-md-avancement`. Tous les identifiants de commits ont changé ; un commit devenu vide a disparu.

**Vérifications** :

- Fichiers de tête identiques avant et après sur les trois branches.
- Aucun des chemins retirés dans l'historique cloné ; `git fsck` sans erreur.
- Clone complet neuf depuis GitHub : environ 0,5 Mo.
- Sur ce clone : détecteur de secrets et ses tests OK, build backend OK, 21/21 tests, typage mobile OK (migrations appliquées avec `psql`).
- Pas de test de mutation : aucun code modifié.

**À faire par chaque collaborateur** : recloner. Ne pas merger ni pousser depuis un ancien clone, ce qui réintroduirait les anciens fichiers. Un travail non poussé se reporte par `git cherry-pick` ou `git format-patch` sur un clone neuf.

**Limite** : GitHub conserve les anciens commits référencés par les anciennes pull requests, et la taille affichée du dépôt (environ 84 Mo) n'a pas encore baissé. Seul le support GitHub peut les purger.

### Étape 1 ter : améliorations de la CI (2026-11-30)

**Pourquoi** : la CI n'attrapait ni une migration oubliée après un changement de `schema.prisma`, ni une image Docker cassée (`make all` en dépend), et n'affichait pas la couverture.

**Ce qui change** (`.github/workflows/ci.yml` uniquement) :

- Job backend : `prisma migrate diff --exit-code` après les migrations ; tests lancés avec `--experimental-test-coverage` (affichage, sans seuil bloquant).
- Nouveau job *Docker* : `docker build` de l'image backend, sans publication.

**Alternatives écartées** : seuil de couverture bloquant (peu de tests aujourd'hui, il ne mesurerait rien d'utile) ; lint (aucun linter configuré dans le projet).

**Tests en local** (la CI GitHub reste bloquée par la facturation) : toutes les étapes rejouées avec une base PostgreSQL 16 jetable : secrets, migrations, build, 21/21 tests, typage mobile, build Docker, contrôle de dérive sans différence.

**Mutation** : ajout d'un modèle à `schema.prisma` sans migration → `prisma migrate diff --exit-code` échoue (code 2), détecté par le nouveau contrôle. Schéma restauré, non commité.

### Étape 2 : secrets, dépendances et tests manquants (2026-11-30)

**Pourquoi** : le sujet fait échouer le projet si des identifiants sont publics ; 6 mutations de l'étape 1 survivaient ; `npm audit` signalait une vulnérabilité critique.

**Ce qui change** :

- **Secrets** : `docker-compose.yml` ne contient plus de mot de passe (variables `${...}` obligatoires, échec explicite si absentes) ; les `.env.example` n'ont que des valeurs factices. `make env` (`scripts/init-env.sh`) génère `.env`, `backend/.env` et `mobile/.env` avec des secrets aléatoires, sans jamais écraser ni afficher. Le seed lit `SEED_PASSWORD` (12 caractères minimum) et refuse de tourner en production. `project_dump.txt` est retiré du suivi. PostgreSQL et Mailpit n'écoutent plus que sur `127.0.0.1`.
- **Détecteur** (`scripts/check-secrets.sh`) : mots de passe littéraux dans les YAML, identifiants dans les URL, valeurs non factices dans les `.env.example`, hashs bcrypt. Il détecte les anciens écarts (vérifié sur `main` avant cette étape).
- **Tests ajoutés** (44) : `auth_middleware.ts`, `socket_auth.ts`, `user_tokens.ts`, `playlist_members.ts`, `vote_integrity.ts`.
- **Dépendances** : `npm audit fix`, plus des `overrides` : `effect` (backend, fixé en dur par Prisma), `minimatch`, `zod` et `glob` (mobile, outillage Expo). 0 vulnérabilité des deux côtés. La CI échoue désormais sur `npm audit`.

**Alternatives écartées** : `npm audit fix --force` (rétrograde Prisma en 6 et Expo en 52) ; gitleaks (dépendance externe, option restante).

**Limites** :

- Les `overrides` forcent des versions majeures différentes de celles prévues par Expo (`zod` 4, `glob` 15) : `tsc` et `expo export --platform web` passent, mais **Android et iOS ne sont pas vérifiés**.
- Le détecteur n'analyse toujours pas l'historique git.
- Les anciennes valeurs commitées restent dans l'historique (voir « Incident à clore »).
- Utilisateurs existants : une base créée avec l'ancien `docker-compose.yml` doit être recréée (`make clean`).
- Les tests Socket.IO et de jetons attendent des délais courts (300 ms) : possibles lenteurs, pas de test de charge.
- Reste ouvert : base de test dédiée (les tests effacent toujours la base de `backend/.env`).

**Tests en local** (CI GitHub bloquée, jugée équivalente) : base PostgreSQL 16 jetable ; secrets (detecteur : 26 cas, dépôt propre), migrations, dérive du schéma, build, 65/65 tests, `tsc` mobile, `npm audit` des deux côtés, build Docker. `make env` testé dans un clone neuf (fichiers en `600`, aucune valeur affichée) ; compose refuse de démarrer sans `.env` ; seed refusé en production ou avec un mot de passe court.

**Mutations** : les 6 mutations survivantes de l'étape 1 sont rejouées et détectées (vote ancien non retiré : 3 échecs ; JWT sans signature : 5 ; vérification de lecture Socket.IO retirée : 1 ; propriétaire non exigé pour les membres : 2 ; expiration du reset retirée : 1 ; index unique supprimé : 1). Détecteur de secrets : 4 mutations (YAML aveugle, URL toujours acceptée, `.env.example` non vérifié, motif bcrypt cassé), 4 détectées. Toutes annulées.

### Étape 3 : durcissement de l'API (2026-11-30)

**Pourquoi** : le sujet exige une protection contre la force brute et le vol de session, et que chaque utilisateur n'accède qu'à ses données. L'API acceptait n'importe quelle entrée, renvoyait des détails internes (`debugUserObj`, `error.message`, `passwordHash` à la connexion Google), autorisait toute origine et ne limitait rien.

**Ce qui change** :

- **Validation** (`src/validation.ts`, zod) de toutes les entrées REST : e-mail normalisé, mot de passe de 8 à 72 caractères (limite de bcrypt), tailles, types stricts, URL http(s), UUID dans les chemins, rôles. Un `isPublic: "true"` ou un objet à la place d'une chaîne est refusé. Corps limité à 100 Ko. Les identifiants Socket.IO sont validés aussi.
- **Fuites** : plus de `debugUserObj` ; `error.message` n'est plus renvoyé sauf messages connus (`src/httpErrors.ts`) ; la connexion Google ne renvoie plus l'objet complet ; en-têtes de sécurité (`helmet`) ; gestionnaire d'erreurs final sans trace ; « mot de passe oublié » répond pareil que le compte existe ou non, même si l'envoi échoue. Comparaison bcrypt factice pour un compte inconnu.
- **Limitation de débit** (`src/rateLimit.ts`) : compteurs **en base** (table `RateLimit`, incrément atomique en une requête), donc partagés entre instances, sans état local. Connexion : 5 essais par compte et IP, 30 par IP, sur 15 min ; inscription, mot de passe oublié, jetons, Google, recherche, plus une limite globale de 300 par minute. Les e-mails sont hachés dans les clés.
- **Sessions** : le JWT porte une version (`tokenVersion` en base), vérifiée à chaque requête REST et à chaque connexion Socket.IO. Elle est incrémentée au reset de mot de passe et par `POST /api/auth/logout`. Algorithme HS256 imposé. Le serveur refuse de démarrer sans `JWT_SECRET` de 32 caractères.
- **CORS** : liste blanche `CORS_ORIGINS` (REST et Socket.IO), sans `credentials` (l'authentification passe par l'en-tête). `TRUST_PROXY` règle la confiance dans `X-Forwarded-For`.
- **Socket.IO** : un membre retiré ou une playlist rendue privée expulse les sockets concernés de la room (`revalidateRoom`, valable avec plusieurs instances).
- **Codes HTTP** : modifier ou supprimer la playlist d'autrui renvoie 403 (500 avant), retirer un vote inexistant 404, identifiants erronés 401, e-mail déjà pris 409. Ajouter un morceau sans droit ne crée plus de ligne `MusicTrack`.
- Migration `20261130180000_api_hardening`. Le routeur et l'application sont séparés (`src/app.ts`) pour être testables.

**Alternatives écartées** : limiteur en mémoire (cassé dès deux instances) ; Redis (service de plus à héberger, 0 € mais inutile : PostgreSQL suffit à ce volume) ; verrouillage du compte après N échecs (permet de bloquer un tiers) ; cookies HttpOnly (le mobile natif n'en bénéficie pas) ; refresh tokens (reporté).

**Limites** :

- Le mobile n'appelle pas encore `/api/auth/logout` ; jeton toujours en `AsyncStorage`.
- Fenêtre fixe : une rafale à cheval sur deux fenêtres peut doubler la limite. Chaque requête authentifiée coûte une lecture indexée supplémentaire (vérification de la version).
- L'égalisation du temps de `/login` n'est pas mesurée.
- Un mot de passe de plus de 72 caractères est désormais refusé à l'inscription et au reset (bcrypt l'aurait tronqué en silence) ; la connexion n'est pas bornée à 72.
- Mobile et migration non rejoués sur appareil ; CORS réglé pour l'Expo web local par défaut.

**Tests en local** (CI GitHub bloquée, jugée équivalente) : base PostgreSQL 16 jetable, migrations sur base vide, aucune dérive du schéma, build, **122/122 tests** (53 ajoutés : `api_hardening.ts`, 4 tests Socket.IO, 4 tests du middleware), `npm audit` 0, détecteur de secrets, build Docker.

**Mutations** (16 retenues, toutes annulées, aucune commitée) : limite de débit désactivée ou non cumulative, mot de passe sans minimum, URL non filtrée, corps non remplacé par la valeur validée, vérification de version de session retirée, algorithme JWT non imposé, reset sans révocation, CORS ouvert, mapping 403 retiré, contrôle d'édition avant création du morceau retiré, erreur d'envoi relancée, hash renvoyé à la connexion Google, `helmet` retiré, limite globale retirée, expulsion de room retirée : 15 détectées au premier passage ; la limite globale survivait, d'où un test ajouté, puis détectée. Une mutation de l'authentification Socket.IO (décodage sans vérification) a été écartée : elle cassait le code (import manquant) et ne prouvait rien ; le contrôle de session Socket.IO est couvert par le test du jeton révoqué.

### Étape 3 bis : déconnexion mobile (2026-11-30)

**Pourquoi** : la révocation de session existait côté serveur (étape 3) mais le bouton « Déconnexion » ne faisait qu'effacer le jeton local : un jeton volé restait valable jusqu'à son expiration.

**Ce qui change** :

- `mobile/src/session.ts` : `logout()` appelle `POST /api/auth/logout` avec le jeton, puis efface le jeton local **dans tous les cas** (réseau coupé, serveur en erreur, jeton déjà expiré) pour que l'utilisateur puisse toujours sortir. Sans dépendance à React Native, donc testable avec Node.
- `UserScreen.tsx` utilise `logout()`.
- Premiers tests mobiles (`npm test`, `node:test` + `tsx`), ajoutés à la CI.

**Alternative écartée** : ne pas effacer le jeton local si le serveur échoue (piégerait l'utilisateur hors ligne).

**Limites** : si le réseau est coupé, la session reste valable côté serveur jusqu'à expiration (1 h) ; le retour automatique à la connexion sur 401 n'existe pas ; écran non testé sur appareil.

**Tests en local** : 6 tests mobile, `tsc --noEmit`, `npm audit` 0. **Mutations** (5, annulées) : jeton jamais effacé (4 échecs), effacement hors `finally` (3), jeton non envoyé (1), appel sans jeton (1), révocation toujours annoncée (2) : 5 détectées.

### Étape 4 : journal des actions (2026-11-30)

**Pourquoi** : le sujet exige que toute action mobile génère un log serveur avec la plateforme, l'appareil et la version de l'application. Rien n'était transmis ni journalisé.

**Ce qui change** :

- **Mobile** : `apiFetch` (`src/api.ts`) remplace `fetch` pour tous les appels au back-end et ajoute `X-Client-Platform` (ios, android, web), `X-Client-Device` (modèle, via `expo-device`) et `X-Client-App-Version` (via `expo-constants`). Les mêmes valeurs sont envoyées à la connexion Socket.IO (`auth.client`). Logique pure dans `src/client.ts` (assainissement, fusion des en-têtes), testée.
- **Backend** : `requestLogger` (premier middleware) écrit à la fin de chaque réponse **une ligne JSON** : `time`, `requestId` (renvoyé aussi dans `X-Request-Id`), `method`, `route`, `status`, `durationMs`, `userId`, `ip`, `client`, `userAgent`, `level` (`info`, `warn` pour 4xx, `error` pour 5xx). Les refus (401, 404, 413, 429) sont journalisés. Socket.IO : connexion, refus d'authentification, accès à une playlist (accordé ou refusé), sortie, déconnexion.
- **Sans état local** : journal sur la sortie standard, une ligne par événement ; l'hébergement agrège (`docker logs`, collecteur). Rien n'est stocké en base, donc aucun coût d'écriture ni de purge.
- **Confidentialité** : ni mot de passe, ni jeton, ni en-tête `Authorization`, ni corps, ni **query string** (le lien de vérification d'e-mail porte un jeton), ni adresse e-mail. Les identifiants de la route sont remplacés par `:id`. Les valeurs fournies par le client sont contrôlées : absentes → `unknown`, hors jeu de caractères attendu ou trop longues → `invalid`, jamais recopiées brutes. Le JSON échappe les retours à la ligne : pas de fausse ligne de journal.

**Alternatives écartées** : table `ActionLog` en base (une écriture par requête, purge à gérer, inutile tant qu'un collecteur de logs existe) ; refuser les requêtes sans en-têtes client (casserait le web, curl et les tests) ; `expo-device` remplacé par `Platform` seul (pas de modèle d'appareil).

**Limites** :

- L'identification est **déclarative** : un client malveillant peut mentir sur sa plateforme ou sa version. Le journal sert à l'exploitation et à l'audit, pas à l'authentification.
- Pas de rotation ni de rétention gérées par l'application (à la charge de l'hébergement).
- Les actions purement locales du mobile (navigation, saisie) ne passent pas par le serveur et ne sont donc pas journalisées.
- Non vérifié sur appareil : valeurs réelles de `expo-device` et `expo-constants`.

**Tests en local** (CI GitHub bloquée, jugée équivalente) : base PostgreSQL 16 jetable, migrations, aucune dérive, build, **134/134 tests backend** (12 ajoutés dans `action_logs.ts`), 14 tests mobiles (8 ajoutés), `tsc` mobile, `npm audit` 0 des deux côtés, export web Expo, build Docker, détecteur de secrets.

**Mutations** (15, annulées, aucune commitée), toutes détectées : journal retiré de l'application (7 échecs), query string journalisée, UUID non remplacés, plateforme jamais lue, valeur client recopiée sans contrôle, `userId` jamais renseigné, niveau `warn` supprimé, corps de requête ajouté au journal, client socket non conservé, journal d'accès socket retiré, journal d'échec d'authentification socket retiré (côté backend, `action_logs.ts`) ; assainissement des en-têtes retiré, longueur non bornée, en-têtes existants perdus, version non envoyée (côté mobile, `client.test.ts`).

### Correctif de l'issue #10 : doublons de morceaux (2026-11-30)

**Constat** : la capture jointe montre le même morceau deux fois dans une playlist, avec 4 et 2 votes. La contrainte `(providerId, provider)` existait déjà sur `MusicTrack`, donc le doublon est dans `PlaylistItem` : rien n'empêchait d'ajouter deux fois le même morceau à une playlist (double clic, deux appareils, requêtes simultanées).

**Pourquoi pas la piste de l'issue** (rendre `url` unique sur `MusicTrack`) : `MusicTrack` est déjà unique par `(providerId, provider)` et l'URL Deezer en est dérivée ; une contrainte sur `url` n'aurait pas empêché le doublon constaté, qui porte sur la liaison playlist ↔ morceau.

**Ce qui change** :

- Contrainte `@@unique([playlistId, trackId])` sur `PlaylistItem`. La migration `20261130190000_unique_playlist_track` **fusionne d'abord les doublons existants** : on garde l'entrée la plus ancienne, les votes des doublons lui sont rattachés (aucun conflit : un utilisateur n'a qu'un vote par playlist), les positions sont renumérotées. Vérifié sur des données réelles : deux entrées à 1 et 2 votes deviennent une entrée à 3 votes.
- Ajouter un morceau déjà présent renvoie **409** « Ce morceau est déjà dans la playlist. » (y compris si dix requêtes arrivent en même temps).
- `findOrCreateTrack` utilise un `INSERT ... ON CONFLICT DO NOTHING` atomique. Le `upsert` de Prisma a été essayé et écarté : 20 appels simultanés échouent sur la contrainte.
- L'URL d'un morceau Deezer doit correspondre à son identifiant (`https://www.deezer.com/[fr/]track/<id>`) : sans ce contrôle, un client pouvait enregistrer le même morceau sous plusieurs identifiants.
- La diffusion Socket.IO (`emitToPlaylist`) est « au mieux » : un échec de diffusion ne transforme plus une écriture réussie en erreur 500 (qui invitait à réessayer, donc à créer un doublon).

**Limites** :

- Deux versions différentes d'un même titre (identifiants Deezer distincts, par exemple album et single) restent deux morceaux : ce sont légitimement deux enregistrements. Fusionner par titre et artiste serait une heuristique risquée.
- La migration supprime des lignes (les doublons) : à lancer en connaissance de cause sur une base contenant des données à garder.

**Tests en local** (CI GitHub bloquée, jugée équivalente) : base PostgreSQL 16 jetable, migrations, aucune dérive, build, **146/146 tests** (12 ajoutés dans `playlist_duplicates.ts`), `npm audit` 0, build Docker, détecteur de secrets. Migration rejouée sur une base contenant des doublons.

**Mutations** (6, annulées, aucune commitée), toutes détectées : gestion de la violation de contrainte retirée (1 échec), `ON CONFLICT DO NOTHING` remplacé (1), contrôle de l'URL Deezer retiré (2), diffusion Socket.IO non protégée (7), mapping 409 retiré (2), contrainte unique supprimée en base (4).

### Correctif mobile : app utilisable sans module Google natif (2026-12-01)

**Constat** : dans Expo Go, l'app plantait au démarrage (`Failed to get NitroModules`). Le module `react-native-nitro-google-signin` est natif et absent d'Expo Go ; il était importé statiquement, donc son échec de chargement faisait tomber toute l'app.

**Ce qui change** : le module est chargé via `loadOptional` (`mobile/src/optionalModule.ts`). S'il est absent, le bouton « Continue with Google » n'est pas affiché et le reste de l'app (connexion e-mail et mot de passe, playlists) fonctionne. Avec un build de développement, le module est présent et le comportement ne change pas.

**Alternatives écartées** : détecter Expo Go via `expo-constants` (dépend d'une API d'environnement, et ne couvre pas les autres cas où le module manque) ; retirer Google Sign-In (le sujet prévoit la connexion sociale).

**Limites** : la connexion Google reste à tester sur un build de développement. Non vérifié sur Expo Go en conditions automatisées : le correctif a été essayé à la main sur un téléphone Android.

**Tests en local** (CI GitHub bloquée, jugée équivalente) : `tsc` mobile, 17 tests mobiles (3 ajoutés dans `optionalModule.test.ts`).

**Mutations** (2, annulées, aucune commitée), toutes détectées : l'erreur de chargement n'est plus avalée (1 échec) ; `loadOptional` renvoie toujours `null` (2 échecs).

### Correctif de dépendance : `cross-spawn` (2026-12-01)

**Constat** : la CI GitHub (enfin exécutée) échoue sur `main` depuis la PR #20, à l'étape « Audit des dépendances (bloquant) », backend et mobile. Un avis de sécurité publié depuis a classé `cross-spawn` 7.0.0 à 7.0.6 en critique (GHSA-ghv9-86vm-4v8m : injection de commande sous Windows via des fichiers batch). Dépendance transitive de développement.

**Ce qui change** : `npm audit fix --package-lock-only` dans `backend/` et `mobile/` : `cross-spawn` passe de 7.0.6 à 7.1.2. Seuls les deux lockfiles changent, aucun `package.json`.

**Alternative écartée** : rendre l'audit informatif pour retrouver une CI verte. Cela masquerait une vraie alerte au lieu de la corriger.

**Limites** : un nouvel avis peut faire échouer l'audit à tout moment, sans changement de code. C'est le comportement voulu d'un audit bloquant.

**Tests en local** : `npm audit` 0 des deux côtés, `npm ci`, build backend, `tsc` mobile, 146/146 tests backend (base PostgreSQL jetable), 14 tests mobiles. Pas de mutation : aucun code applicatif modifié.

### Skill de test avec Expo Go (2026-12-01)

**Pourquoi** : le premier test sur téléphone a demandé beaucoup d'allers-retours (mot de passe PostgreSQL d'un ancien volume, IP Wi-Fi sous WSL en mode « mirrored », pare-feu Hyper-V, module Google natif absent d'Expo Go, Metro lancé en mode CI, `pkill` qui tue son propre shell). Ce savoir est maintenant dans le dépôt.

**Ce qui change** :

- `.claude/skills/expo-go-test/SKILL.md` : skill de projet (identifié comme aide à l'outillage, rédigé avec l'IA, à relire). Déroulé en 10 étapes (mise à jour, `.env`, IP, base, backend, Metro, diagnostic, guidage, preuve), règles de sécurité et tableau de dépannage symptôme → cause → action. Sépare ce que l'assistant lance de ce que l'utilisateur doit faire (PowerShell administrateur, téléphone).
- `scripts/expo-go-check.sh [ip]` : diagnostic en **lecture seule**, utilisable sans l'assistant. Contrôle PostgreSQL, backend, Metro, manifeste (l'URL annoncée est l'IP LAN), compilation du bundle, `mobile/.env`, module Google optionnel, pare-feu Hyper-V (ports 8081 et 3000) et profil réseau sous WSL, et, avec `BACKEND_LOG`, la présence d'une requête de téléphone dans le journal. Code de sortie 0 ou 1, une action proposée par contrôle en échec.

**Choix** : règle Hyper-V limitée aux ports 8081 et 3000 plutôt que `DefaultInboundAction Allow` (ce dernier ouvrirait aussi PostgreSQL et Mailpit à tout le réseau). Les contrôles déterministes sont dans un script plutôt que dans le texte du skill : ils sont testables et réutilisables.

**Alternatives écartées** : `--tunnel` (service tiers, ngrok) ; skill seul sans script (non testable) ; script qui démarre aussi les services (effets de bord, et `make dev` fait déjà une partie du travail).

**Limites** :

- Conçu pour WSL en mode « mirrored » et pour un téléphone Android ; les contrôles Windows sont ignorés hors WSL.
- Le script prouve que Metro et le backend sont joignables depuis le PC, pas depuis le téléphone ; seule la ligne « Téléphone » (journal du backend) le prouve.
- Le script n'est pas dans la CI (il exige Metro, le backend et Windows).

**Tests en local** : `bash -n`, exécution sur l'environnement réel (exit 0, 11 contrôles OK) et sur une IP sans service (exit 1, une action par échec), détecteur de secrets.

**Mutations** (4, annulées, aucune commitée), toutes détectées par les deux scénarios (sain attendu à 0, IP sans service attendue à 1) : `ko()` ne fait plus échouer le script (le scénario défaillant renvoie 0) ; test du manifeste inversé (le scénario sain échoue) ; mauvais motif pour `loadOptional` (idem) ; mauvais port du backend (idem).
### Build de développement Android (2026-12-01)

**Pourquoi** : Expo Go ne contient pas le module natif de connexion Google (`react-native-nitro-google-signin`). Pour tester Google Sign-In, il faut un build de développement : une APK de debug qui embarque le module et se connecte à Metro.

**Ce qui change** : dépendance `expo-dev-client` ; cibles `make android-build` (prebuild, puis `gradlew assembleDebug`, arm64) et `make dev-client` (Metro en mode client de développement). Le dossier `mobile/android/` est généré et reste ignoré par git.

**Alternatives écartées** : EAS Build (cloud : quota gratuit limité, compte requis, contraire à la règle « aucun service pouvant facturer ») ; `expo run:android` seul (même résultat, mais sans étape reproductible dans le Makefile).

**Prérequis machine** (hors dépôt) : JDK 17 ; SDK Android avec `platforms;android-36`, `build-tools;36.0.0` et les licences acceptées ; `ANDROID_HOME` défini. Le premier build prend environ 8 minutes (téléchargement du NDK et de CMake par Gradle).

**Installation sur téléphone** : activer le débogage USB, `adb install -r mobile/android/app/build/outputs/apk/debug/app-debug.apk` (depuis Windows avec WSL : `adb.exe`), lancer `make dev-client`, saisir l'adresse de Metro dans l'app. Le back-end est joint via `EXPO_PUBLIC_API_URL` (`mobile/.env`, ignoré par git). Sous WSL en mode mirrored, une règle de pare-feu Hyper-V doit autoriser les ports 8081 et 3000.

**Google Sign-In** : il faut un client OAuth **Android** (console Google) avec le package `com.musicroom.app` et l'empreinte SHA-1 de la clé de signature. La clé de debug est générée par le prebuild ; son SHA-1 n'est pas un secret. Un build de production devra utiliser une autre clé.

**Limites** :

- Non vérifié sur appareil : l'installation de l'APK et Google Sign-In (la console Google n'est pas configurée).
- Android uniquement ; iOS exige macOS et un compte développeur.
- Le build n'est pas dans la CI (SDK Android lourd, minutes comptées).

**Tests en local** : `npm audit` 0, `tsc` mobile, 14 tests mobiles, `make -n android-build`, build réel `assembleDebug` réussi (APK de 73 Mo). Pas de mutation : aucune logique applicative modifiée.

### Skill d'arrêt et de nettoyage Expo Go (2026-12-01)

**Pourquoi** : le test Expo Go laisse des processus (Metro, backend, observateur `tsx watch` orphelin), des conteneurs, des ports ouverts, une URL d'API spécifique dans `mobile/.env` et une règle de pare-feu Windows. Lors du premier arrêt à la main, deux processus `tsx watch` orphelins sont restés, sans port ouvert.

**Ce qui change** :

- `scripts/expo-go-stop.sh [--dry-run] [--clean]` : arrête Metro et le backend **par PID**, uniquement si le répertoire courant du processus est dans le dépôt (jamais `pkill -f`, qui peut tuer son propre shell) ; `docker compose down` (la base est conservée) ; vérifie les ports 3000, 8081, 5432 et 8025 (code de sortie 1 si l'un reste occupé). `--dry-run` n'agit pas. `--clean` remet `EXPO_PUBLIC_API_URL` de `mobile/.env` par défaut et signale la règle de pare-feu Hyper-V `MusicRoomWSL`.
- `scripts/test-expo-go-stop.sh` : 6 scénarios avec de faux serveurs (simulation sans effet, arrêt réel, processus extérieur épargné, code de sortie, `--clean`, `.env` conservé sans `--clean`).
- `.claude/skills/expo-go-stop/SKILL.md` : skill associé, qui sépare ce que l'assistant fait de ce que seul l'utilisateur peut faire (retirer la règle de pare-feu : droits administrateur).

**Décisions** : le nettoyage ne supprime jamais la base ni les `.env` (`make clean` reste une action explicite, après confirmation). Un processus hors du dépôt qui occupe un port est signalé, pas tué. La règle de pare-feu n'est pas retirée par le script : elle exige PowerShell administrateur.

**Alternatives écartées** : `pkill -f` ; `SIGKILL` par défaut (laisse le temps d'un arrêt propre) ; `--clean` qui exécute `make clean` (perte de données) ; ajouter le test à la CI (dépend de ports locaux et de `node`/`ss`).

**Limites** : conçu pour Linux/WSL (`ss`, `/proc`). Le script ne retire pas la règle de pare-feu Windows. Test hors CI.

**Tests en local** : `bash -n`, 6/6 scénarios de `test-expo-go-stop.sh`, exécution réelle de `--clean` sur l'environnement (Metro, backend et conteneurs arrêtés), détecteur de secrets.

**Mutations** (5, annulées, aucune commitée), toutes détectées par `test-expo-go-stop.sh` : contrôle du dépôt retiré (un processus extérieur est tué : 2 échecs) ; `--dry-run` tue quand même (1) ; aucun processus arrêté (1) ; `--clean` ne modifie plus `mobile/.env` (1) ; un port occupé ne fait plus échouer (1).

### Guide d'utilisation de Claude Code (2026-12-01)

**Pourquoi** : les règles, les skills, les commandes de test et les pièges rencontrés étaient dispersés entre `CLAUDE.md`, ce document et l'historique des PR. Un nouveau membre de l'équipe (ou une nouvelle session) devait tout redécouvrir.

**Ce qui change** : `docs/guide.md`, un guide en 8 parties : démarrage rapide, règles appliquées par Claude Code, skills disponibles et création d'un skill, commandes de test (dont tester sans effacer la base de développement) et méthode de mutation, déroulé d'une étape, bonnes pratiques, pièges déjà rencontrés, index des fichiers.

**Choix** : le guide renvoie à `CLAUDE.md` pour les règles de fond (il ne les remplace pas, `CLAUDE.md` fait foi) afin d'éviter deux sources de vérité. Les commandes ont été relevées dans le `Makefile`, les `package.json` et la CI au moment de l'écriture.

**Limites** : le guide devra suivre les évolutions des commandes et des skills. Rédigé avec l'IA, à relire.

**Tests** : documentation seulement. Détecteur de secrets lancé ; liens relatifs et commandes recoupés avec le dépôt. Pas de mutation : aucun code modifié.


### Frontend Concept G (2026-12-03, branche `frontend/design`)

**Pourquoi** : remplacer l'interface de test (écrans bruts `Home` / `User` / `Playlist`) par l'application réelle, fidèle à la direction artistique retenue, le concept G « Two layers » du prototype HTML : archive grise, brute, objets physiques (cassette, vinyle), puis Cinema Mode comme seconde couche. Aucune modification du back-end.

**Ce qui change** (tout est dans `mobile/`) :

- **Design system** : `src/theme` (papier `#e9e8e4`, encre `#161616`, filets à 18 %, gris à 62 %, valeurs du concept G) ; police **Fragment Mono** (SIL OFL, `assets/fonts/`, convertie de woff2 en ttf) ; briques `components/ui.tsx` (`Txt`, `Key`, `Field`, `Hair`, `SectionLabel`, `Square`), `Screen`, `TopBar`, `VoteBox`, `TrackRow`, `MiniPlayer` ; objets dessinés avec des `View` (`Cassette`, `Sleeve` pochette + vinyle, `Glow`). Pas d'angles arrondis, tout en capitales, texte secondaire en gris.
- **Couche données, sans React Native donc testable avec Node** : `services/http.ts` (client `fetch`, jeton Bearer, `ApiError`, 401 avec jeton = session expirée), `services/endpoints.ts` (une fonction par route du back-end), `lib/roomState.ts` (réducteurs idempotents des événements Socket.IO), `lib/permissions.ts` (miroir des règles du back-end, pour masquer les boutons seulement), `lib/jwt.ts`, `lib/format.ts`, `lib/tint.ts`, `lib/cover.ts`.
- **Session et navigation** : `AuthContext` (jeton + utilisateur dans `AsyncStorage`, déconnexion qui révoque la session côté serveur, retour automatique à la connexion sur 401) ; la pile d'écrans dépend de la session (pas de navigation manuelle après connexion). `PlayerContext` : morceau sur la platine, affiché par le mini-lecteur persistant.
- **Écrans** : Login, Register, ForgotPassword, ResetPassword (lien profond conservé) ; **Library** (mes playlists en cassettes ou en index, filtres, création) ; **Room** (cassette, rôle, voyant LIVE, classement par votes, vote en case, ajout / retrait, visibilité, suppression) ; **Search** (recherche Deezer via le back-end, ajout) ; **Members** (propriétaire : invitation par e-mail, rôles VOTER / EDITOR, retrait) ; **Player** (pochette et vinyle, file d'attente, infos) ; **Cinema** (plein cadre, bandes noires, lumière qui respire, commandes qui s'effacent) ; **Account**.
- **Temps réel** : `hooks/useRoom.ts` charge la Room en REST puis la tient à jour par Socket.IO (`track_added`, `track_removed`, `add_vote_to_track`, `remove_vote_from_track`, `track_reordered`) ; rejoint la room à chaque (re)connexion et recharge pour rattraper les événements manqués.
- Dépendance ajoutée : `expo-font` (chargement de la police). Aucune autre.

**Décisions** :

- Les couleurs de teinte (halo, liseré de cassette, vinyle) sont **dérivées de l'identifiant** (`lib/tint.ts`), pas de la pochette : aucune bibliothèque d'analyse d'image. Les codes « MX-595 » sont dérivés de l'identifiant aussi : habillage visuel, pas une donnée du back-end.
- Pas de dégradé radial natif : le halo empile 20 disques translucides (`Glow`). Pas de `react-native-svg` ni de `expo-linear-gradient`.
- Texte de l'interface en anglais capitales (comme le prototype) ; les messages d'erreur du back-end sont affichés tels quels (en français). Pas d'internationalisation.
- Les droits affichés (`lib/permissions.ts`) ne servent qu'à masquer des boutons ; le back-end reste seul juge.

**Limites et écarts avec le prototype** (rien n'est simulé) :

- **Son : voir la section « Frontend, phase finale » ci-dessous.** Le lecteur existe désormais (`expo-audio`) et joue la `previewUrl` que le back-end fournira (option A retenue) ; tant que le champ n'existe pas, chaque morceau est affiché « NO AUDIO ».
- **Pas de découverte** : `GET /api/users/playlists` ne renvoie que les playlists dont on est propriétaire ; une playlist partagée ou publique ne s'ouvre que par lien profond (`/playlist/<id>`). Le filtre « OBJECTS / INDEX » et les filtres ALL / PUBLIC / PRIVATE portent sur ces seules playlists.
- **Membres** : `GET /api/playlists/:id/members` est réservé au propriétaire, donc seul le propriétaire voit les contributeurs ; les autres voient leur rôle (`YOU: VOTER`). Les noms des votants ne sont pas disponibles côté API.
- **Pas de déplacement manuel de morceaux** (aucune route, voir « Conformité ») ni de Music Control Delegation, de licences lieu / horaire, d'amis, de profil, de liaison de compte social : absents du back-end.
- Grain de pellicule, sous-titres et vignette du Cinema Mode du prototype non reproduits (pas de donnée réelle pour les sous-titres). L'ouverture « clip-path » du prototype est approchée par un zoom et des bandes qui se ferment.
- Pochette du Cinema Mode : le back-end stocke `cover_medium` (250 px) ; l'application demande la version 1000 px par la même adresse Deezer (`lib/cover.ts`), avec repli sur l'originale en cas d'échec. Non vérifié contre Deezer réel.
- Connexion Google : le bouton existe sur mobile natif seulement (inchangé). L'adresse du back-end est réglable dans l'application (écran Settings, phase finale).
- Recherche : appel Deezer **non testé** ici (hôte bloqué dans l'environnement de développement) ; ajout testé avec des morceaux saisis directement par l'API.

**Alternatives écartées** : WebView du prototype (interdit, non natif) ; `react-native-svg` pour dessiner les objets (dépendance de plus, les `View` suffisent) ; bibliothèque d'état (Redux, Zustand) : deux contextes React suffisent ; `socket.io` en singleton global (l'ancienne version rejoignait la room une seule fois, sans reprise après coupure) ; mise à jour optimiste des votes (le back-end renvoie la liste classée, plus simple et toujours juste).

**Tests en local** :

- `tsc --noEmit` : correct. `npm test` (mobile) : **52 tests**, 52 réussis (contre 17 avant).
- Vérification de bout en bout dans un navigateur (Expo web, Chromium, 390 × 844) contre le **vrai back-end** (PostgreSQL 16 local, migrations et seed) : connexion, Library, Room, vote (le morceau change de rang), Player, file d'attente, Cinema, mini-lecteur, index, Account, déconnexion ; deux sessions (Alex, Marie) : le vote de l'une apparaît chez l'autre sans rechargement ; lien profond `/playlist/<id>` ; invitation d'un membre. Aucune erreur console. **Non vérifié** : appareil Android / iOS réel, Expo Go, Google Sign-In, Deezer.
- Détecteur de secrets : aucun secret. Le `backend/.env` local de test est ignoré par git.

**Mutations** (6, annulées, aucune commitée) : le vote ne déplace plus l'ancien vote (2 échecs) ; un `VOTER` peut modifier (1) ; déconnexion sur 401 sans jeton (1) ; retrait comparé à l'id de ligne plutôt qu'à l'id du morceau (1) ; mauvaise URL de retrait de morceau (1) : détectées. La sixième (`round` remplacé par `floor` dans `formatTotalMinutes`) a **survécu** ; un test de frontière (`100 s → 2 MIN`) a été ajouté, la mutation est désormais détectée.

### Frontend, phase finale (2026-12-03, branche `frontend/design`)

**Périmètre** : strictement le mobile (`mobile/`) et la documentation. Le back-end (code, schéma, migrations, services, routes, configuration) n'a **pas** été modifié. Services retenus : **Music Track Vote** et **Music Playlist Editor** (Music Control Delegation hors périmètre). Les routes manquantes sont décrites comme **propositions à relire** dans [`docs/frontend-backend-contracts.md`](frontend-backend-contracts.md).

**Ce qui a été ajouté**

- **Lecteur audio réel** (`expo-audio`, `PlayerContext`) : une seule instance partagée par le Player, le mini-lecteur et le Cinema Mode, donc la lecture continue quand on change d'écran. Lecture / pause, précédent (recommence si > 3 s) / suivant, seek par la règle (glisser), progression et durée **réelles** (`--:--` tant qu'elles sont inconnues), enchaînement automatique sur le morceau suivant **dans l'ordre du back-end** (file à jour par Socket.IO, morceaux sans extrait sautés), une nouvelle tentative avec une URL fraîche si la source échoue puis message d'erreur. Aucun son ni progression simulés. Source : `track.previewUrl`, fournie par le back-end (option A) ; sans elle : « NO AUDIO ». Logique pure et testée : `lib/playback.ts`. Le mobile n'appelle jamais Deezer. Lecture en arrière-plan non activée (demande un build natif).
- **Adresse du back-end réglable** (exigence V.5) : écran **Settings** (avant et après connexion). Saisie validée (`lib/apiUrl.ts` : http / https, sans identifiants, `/api` final retiré), **TEST** (le serveur doit répondre comme le back-end Music Room, `services/backendCheck.ts`), **SAVE**, **RESET** vers la valeur par défaut (`EXPO_PUBLIC_API_URL`, inchangée). REST, Socket.IO et la déconnexion relisent l'adresse courante à chaque usage (`config.ts`, `BackendContext`). **Changer d'adresse déconnecte d'abord l'utilisateur** : une session (jeton JWT) appartient à un serveur ; le serveur d'origine révoque le jeton, ou le jeton est simplement oublié s'il est injoignable. Les requêtes portent plateforme / appareil / version (déjà en place ; le test de l'adresse aussi).
- **Comptes** : écran **VerifyEmail** (lien profond `verify-email?token=` ou jeton collé à la main : le lien envoyé par le back-end pointe vers `localhost:3000`) ; la connexion d'un compte non validé propose d'aller le valider ; création de playlist **publique par défaut** (sujet) ; tirer pour rafraîchir la bibliothèque ; marge basse et clavier gérés dans `Screen`.
- **Interfaces prêtes mais éteintes** (drapeaux `EXPO_PUBLIC_FEATURES`, tous faux par défaut, « UNAVAILABLE » affiché sinon, aucune requête vers une route absente) : déplacement de morceaux (↑ ↓ en mode EDIT), découverte paginée (DISCOVER), profil à trois niveaux + genres musicaux, amis, événements (licence EVERYONE / INVITED / GEO + TIME, fenêtre horaire, lieu et rayon, **autorisation de localisation demandée au premier usage** avec `expo-location`, position envoyée avec le vote), rattachement Google. Les formulaires valident la cohérence (`lib/events.ts`, `lib/profile.ts`) ; le back-end reste seul juge des droits.
- Dépendances ajoutées : `expo-audio`, `expo-location`, et `expo-asset` épinglé en `~57.0` (sans cela npm installait la version 58, incompatible avec le SDK 57 : le bundle web ne compilait plus). Plugin `expo-location` déclaré dans `app.json` (message d'autorisation iOS).

**Décisions**

- Un seul lecteur audio, au-dessus des écrans (contexte), plutôt qu'un lecteur par écran : sinon la lecture coupe à la navigation.
- Drapeaux manuels (`features.ts`) plutôt que détection automatique par essai des routes : un 404 n'est pas un signal fiable, et un écran qui « essaie » une route absente ressemble à une fonction qui marche.
- Changer d'adresse force la déconnexion : évite d'envoyer un jeton d'un serveur à un autre.
- Le TEST d'adresse s'appuie sur le 404 JSON `{ "error": "Route introuvable." }` du back-end faute de route de santé (à remplacer, voir contrats §8).
- Alternatives écartées : appeler Deezer depuis le mobile (contourne « le back-end est la référence » et échoue sur le web faute de CORS) ; bibliothèque de dates pour le formulaire d'événement (saisie `AAAA-MM-JJ HH:MM`, plus simple, moins agréable) ; sélecteur de carte pour le lieu (dépendance lourde ; le lieu est la position actuelle de l'organisateur).

**Audit du frontend face au sujet (v6)**

| Exigence | État mobile | Branché au back-end existant ? |
| --- | --- | --- |
| Inscription, connexion, validation e-mail, mot de passe oublié (V.1) | ✅ écrans complets avec chargement, validation, erreurs | oui (la validation par lien exige la saisie manuelle du jeton) |
| Connexion Google | 🟡 mobile natif seulement, non vérifiée sur appareil ; pas de bouton web | oui (`/auth/google`) |
| Lier Google à un compte | 🟡 interface prête, éteinte | non : route à créer (contrats §7) |
| Profil public / amis / privé, préférences, amis | 🟡 interfaces prêtes, éteintes | non (contrats §5, §6) |
| Playlist Editor : créer, public / privé, ajouter, retirer | ✅ | oui |
| Playlist Editor : déplacer un morceau | 🟡 interface prête, éteinte | non (contrats §2) |
| Playlist Editor : édition collaborative en temps réel | ✅ Socket.IO (ajout, retrait, classement) | oui |
| Playlist Editor : licence d'édition, invitations | 🟡 rôles `COLLABORATOR` / `VOTER` par e-mail (propriétaire) ; pas de licence | partiel |
| Playlist Editor : découverte des playlists publiques / partagées | 🟡 interface prête, éteinte | non (contrats §3) |
| Track Vote : proposer, voter, classement en temps réel | ✅ un vote par playlist, bascule, classement du serveur | oui |
| Track Vote : événements, licence invités, lieu + plage horaire | 🟡 interface prête (formulaire, localisation, vote avec position), éteinte | non (contrats §4) |
| Lecture / file d'attente suivant l'ordre du serveur | ✅ avec `previewUrl` ; sinon « NO AUDIO » | non : `previewUrl` à fournir (contrats §1) |
| Adresse du back-end configurable (V.5) | ✅ écran Settings | oui |
| Journal des actions : plateforme, appareil, version (V.6) | ✅ en-têtes sur chaque requête REST et auth Socket.IO ; vérifié dans le journal du vrai back-end (`platform: web`) | oui |
| Protection : accès limité à ses données (V.6) | ✅ côté mobile : 401 → retour à la connexion, droits masqués ; le contrôle reste au back-end | oui |
| Music Control Delegation | hors périmètre | — |

**Tests (état réel)**

| Niveau | Résultat |
| --- | --- |
| `npx tsc --noEmit` (mobile) | correct |
| `npm test` (mobile, logique pure) | **85 tests**, 85 réussis (52 avant la phase finale) |
| Export web (`expo export --platform web`) | correct, avec et sans drapeaux |
| **Contre le vrai back-end** (Chromium 390 × 844, PostgreSQL 16 local, SMTP local de capture) : réglage d'adresse (refus d'une adresse sans schéma, serveur injoignable, autre serveur, `/api` retiré), REST et Socket.IO sur l'adresse réglée, compte non validé puis jeton faux puis vrai jeton (lien reçu par e-mail), connexion, création publique par défaut, ajout en direct de morceaux par un autre client, écrans « UNAVAILABLE » sans requête vers les routes absentes, Player « NO AUDIO », changement d'adresse connecté = déconnexion + jeton effacé | 28 vérifications réussies, aucune erreur console |
| **Avec un serveur simulé** (`mock`, implémente les contrats proposés et sert de vrais fichiers audio WAV) : lecture réelle (position qui avance, pause qui fige, seek, fin de morceau → suivant, saut d'un morceau sans extrait, lecture conservée avec le mini-lecteur), source cassée → erreur, déplacement manuel + second client mis à jour par Socket.IO, vote avec position, découverte paginée, profil, amis, création d'événement GEO + TIME (corps envoyé vérifié) | 25 vérifications réussies. **À ne pas confondre avec une validation du back-end** : ces routes n'existent pas. |
| Appareil Android / iOS réel, Expo Go, build natif | **non fait** : aucune lecture audio native, aucune autorisation de localisation native, aucun Google Sign-In, aucun clavier / encoche réels n'ont été vérifiés |
| Recherche Deezer | non testée (hôte bloqué ici) |

Vérifications faites dans un navigateur avec Playwright ; scripts et serveur simulé versionnés dans `mobile/e2e/` (voir son `README.md` pour les rejouer ; Playwright n'est pas une dépendance du projet).

**Mutations** (annulées, aucune commitée) : 13 mutations sur la logique ajoutée (adresse : identifiants tolérés, suffixe `/api` conservé, schéma non exigé ; test du back-end : statut non contrôlé, JSON sans `error` accepté ; drapeaux tous allumés ; événement : rayon minimal, fin = début, contrôles hors GEO + TIME ; déplacement dans le mauvais sens ; genres : doublons, nombre non borné ; client HTTP : adresse figée). 12 détectées d'emblée ; « statut non contrôlé » avait **survécu** (un test avec un autre statut + JSON `{ error }` a été ajouté, la mutation est désormais détectée).

**Limites restantes**

- Aucune lecture audio ne peut être entendue avec le back-end actuel (pas de `previewUrl`).
- Les interfaces à drapeau ont été exercées uniquement contre le serveur simulé.
- Pas de lecture en arrière-plan, pas de notification de lecture sur l'écran verrouillé.
- Le formulaire d'événement saisit les dates à la main (`AAAA-MM-JJ HH:MM`, heure locale).
- Pas d'écran pour la licence d'édition ni pour accepter une invitation.
- Le rejet `NotSupportedError` d'`HTMLAudio.play()` sur une source illisible apparaît dans la console du navigateur (web seulement).
- Les erreurs du back-end sont affichées en français, l'interface en anglais capitales (choix de Concept G).

**À faire côté back-end** (détails et formes : `docs/frontend-backend-contracts.md`) : `previewUrl` ; déplacement de morceau ; découverte paginée ; champs d'événement et vote avec position ; profil ; amis ; liaison Google ; liens d'e-mail non codés en dur, renvoi du lien de validation, route de santé, `null` accepté pour `album` / `coverImageUrl`, liste des membres visible par les membres.
