# Avancement : Music Room

Dernière mise à jour : 2026-11-30. Base : `main` au commit `8e9ab4f` ou ultérieur (historique réécrit). Le code applicatif analysé est celui de `8363012`.

Sources : `README.md`, sujet « Music Room » v6, lecture du code. Les constats viennent d'une lecture statique, sauf mention d'une vérification exécutée.

Légende : ✅ présent · 🟡 partiel · ❌ absent

## Vérifications exécutées (2026-11-30)

| Vérification | Résultat |
| --- | --- |
| `npm run build` (backend) | ✅ |
| `npm test` (backend) | ✅ 65 tests, 65 réussis (étape 2) |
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
| Déplacer des morceaux | ❌ | Aucune route de déplacement : l'ordre ne change que par les votes. |
| Visibilité publique / privée | ✅ | Playlist privée réservée au propriétaire et aux membres. |
| Licence d'édition réservée aux invités | 🟡 | Une playlist publique est modifiable par tout non-membre ; pas de réglage pour la restreindre. |
| Trouver les playlists publiques ou partagées | ❌ | La liste ne renvoie que les playlists possédées. |
| Concurrence | ❌ | Position calculée hors transaction à l'ajout, sans contrainte d'unicité ; pas de renumérotation à la suppression. |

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
| Adresse du back-end configurable (V.5) | 🟡 | `EXPO_PUBLIC_API_URL`, fixée au lancement ; pas de réglage dans l'application. |
| Authentification sociale mobile (V.5) | 🟡 | Google natif ; non vérifiée sur appareil. |
| Protection des données (V.6) | 🟡 | JWT et rôles ; voir « Problèmes connus ». |
| Force brute, vol de session (V.6) | ❌ | Pas de limitation de débit ni de révocation de session. |
| Logs des actions mobiles (V.6) | ❌ | Plateforme, appareil et version non transmis. |
| Montée en charge (V.7) | ❌ | Aucune mesure. |
| Tests par couche, CI (V.8) | 🟡 | Tests de services, de modèles, du middleware JWT et de l'authentification Socket.IO ; rien sur les routes HTTP ni le mobile ; CI écrite à l'étape 1, pas encore exécutée sur GitHub. |
| Secrets hors du dépôt (V.8) | 🟡 | Voir ci-dessous. |
| Installation depuis un clone (IV.1) | 🟡 | `Makefile` présent ; non rejoué de bout en bout. |

## Problèmes connus

### Secrets et dépôt (priorité haute)

- **Incident à clore** : le mot de passe PostgreSQL de développement (`docker-compose.yml`, `.env.example`) et le mot de passe du seed ont été commités, et restent dans l'historique. Ils sont remplacés depuis l'étape 2 (secrets générés par `make env`, seed lu dans `backend/.env`), mais **les anciennes valeurs sont à considérer comme compromises** : ne jamais les réutiliser, et recréer toute base qui les utilisait (`make clean`).
- Un ancien `backend/.env` (seule variable relevée : `DATABASE_URL`, valeur de développement) a été retiré de l'historique des branches à l'étape 1 bis. GitHub peut encore servir les anciens commits (voir cette étape).
- `project_dump.txt` a été retiré du suivi à l'étape 2 et est ignoré par git (l'ancien fichier reste dans l'historique ; aucun secret n'y a été relevé).
- `app.json` contient un identifiant client OAuth Google (schéma d'URL iOS). Ce type d'identifiant est embarqué dans l'application et n'est pas un secret, mais à pouvoir justifier en soutenance.

### Sécurité de l'API

- La connexion Google renvoie l'objet utilisateur complet, `passwordHash` compris.
- Certaines réponses 401 exposent `debugUserObj` ; plusieurs routes renvoient `error.message` brut.
- CORS accepte toute origine, avec `credentials`.
- JWT d'une heure, non révocable (même après reset du mot de passe), stocké dans `AsyncStorage`.
- Un membre retiré reste dans la room Socket.IO et continue de recevoir les événements.

### Fonctionnel et qualité

- Retirer un vote inexistant renvoie une erreur 500.
- La suppression d'un morceau retire toutes ses occurrences dans la playlist.
- Deux routes de création de playlist (`/api/playlists` et `/api/users/playlists`).
- À la connexion, « e-mail non vérifié » est masqué par une erreur générique.
- Les tests et le seed effacent la base de développement.
- Le `README.md` est en retard : « Prochaine étape » liste les permissions déjà livrées (PR #8), et `make clean` y est décrit sans la suppression des volumes.

## Feuille de route proposée (à valider)

| # | Étape | Contenu |
| --- | --- | --- |
| 0 ✅ | Documentation de travail | `CLAUDE.md`, `docs/avancement.md` |
| 1 ✅ | CI (PR #12 mergée, non exécutée sur GitHub : quota épuisé) | GitHub Actions : build, tests avec PostgreSQL, typage mobile, détection de secrets |
| 1 bis ✅ | Nettoyage de l'historique | Retrait de `node_modules`, du client généré et de l'ancien `.env` |
| 2 🟡 | Secrets et hygiène | Fait : secrets hors du dépôt, seed, `project_dump.txt`, dépendances, tests manquants. Reste : base de test dédiée |
| 3 | Durcissement de l'API | Validation des entrées, fuites de données, limitation de débit, sessions, CORS |
| 4 | Logs | Plateforme, appareil, version sur chaque action |
| 5 | Documentation API | OpenAPI / Swagger |
| 6 | Playlist Editor | Déplacement, concurrence, licences, découverte |
| 7 | Track Vote | Événements, licences (invités, lieu et horaire), concurrence |
| 8 | Comptes | Liaison sociale, profil, amis, préférences, liens d'e-mail configurables |
| 9 | Mobile | Écrans correspondants, adresse du back-end configurable |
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
