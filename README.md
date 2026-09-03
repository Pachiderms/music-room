# music-room

## Architecture & Stack Technique

L'application **Music Room** est une solution full-stack de création et de gestion de playlists collaboratives en temps réel.

- **Backend** : Node.js (v22), Express, Socket.io (communication bidirectionnelle en temps réel).
- **Base de données & ORM** : PostgreSQL exécuté sous Docker, géré via l'ORM **Prisma 7** et son adaptateur natif `@prisma/adapter-pg`.
- **Frontend / Mobile** : React Native, TypeScript, Expo (Web & Android).

---

## Architecture de la Base de Données & ORM

La couche d'accès aux données s'appuie sur une base de données relationnelle **PostgreSQL** gérée via l'ORM **Prisma 7**.

#### Modèles de données implémentés

- **`User`** : Gestion des comptes utilisateurs (inscriptions e-mail/mot de passe, authentification JWT).
- **`MusicTrack`** : Stockage des métadonnées des morceaux issus de services externes (**Deezer**, **Spotify**) pour éviter la duplication des fichiers audio (`title`, `artist`, `provider`, `providerId`, `url`).
- **`Playlist`** : Structure centrale gérant les playlists (publiques ou privées) et leur créateur.
- **`PlaylistMember`** : Table d'association gérant les collaborateurs et les droits d'accès/rôles (`OWNER`, `COLLABORATOR`, `VOTER`) au sein d'une playlist.
- **`PlaylistItem`** : Représentation d'une piste au sein d'une playlist, incluant son ordre de passage (`position`) et l'utilisateur qui l'a ajoutée.
- **`MusicTrackVote`** : Système de suivi des votes en temps réel sur les pistes des playlists.

#### Contraintes & Sécurité appliquées

- **Strict Typage via Enums** : Utilisation d'enums natifs (`PlaylistMemberRole`, `Provider`) pour éviter toute corruption de données.
- **Prévention du multi-vote** : Contrainte d'unicité `@@unique([itemId, userId])` pour garantir qu'un utilisateur ne vote qu'une seule fois par morceau dans une playlist.
- **Intégrité référentielle** : Suppressions en cascade (`onDelete: Cascade`) configurées sur les playlists pour nettoyer automatiquement les items et votes associés lors de la suppression.
- **Driver Adapter Moderne** : Intégration de `@prisma/adapter-pg` avec `pg.Pool` pour des requêtes PostgreSQL ultra-performantes et stables.

---

## Fonctionnalités Clés & Temps Réel

- **Recherche de Morceaux (API Deezer)** : Recherche dynamique de pistes via l'API Deezer intégrée au backend avec affichage dans une fenêtre modale sur l'application frontend.
- **Collaboration Temps Réel (Socket.io)** :
- Rejointure automatique de rooms isolées par playlist (`playlist:<id>`).
- Ajout et suppression de morceaux synchronisés instantanément sur tous les clients connectés.
- Système de vote dynamique avec réordonnancement automatique de la playlist lors du changement du nombre de votes (`track_reordered`).

- **Support Multi-plateforme (Android & Web)** :
- Détection automatique de l'environnement via `Platform.OS` (`http://localhost:3000` sur Web / `[http://10.0.2.2:3000](http://10.0.2.2:3000)` ou IP LAN sur Android).
- Gestion permissive et dynamique des CORS (`cors({ origin: true, credentials: true })`) pour assurer le bon fonctionnement inter-domaines.

---

### Suite de Tests & Validation

Une suite complète de tests automatisés a été implémentée avec le test runner natif de Node.js (`node:test`) pour valider la robustesse de la base :

- **Tests d'intégration CRUD** : Validation de la création et du comptage sur chaque modèle.
- **Tests des cas aux limites (_Edge Cases_)** :
- Échec attendu lors des tentatives de doublons d'e-mails (Erreur Prisma `P2002`).
- Blocage effectif du double vote par utilisateur sur une même piste.
- Vérification de la suppression en cascade de l'arborescence lors de la suppression d'une playlist.

- **Traçabilité & Nettoyage** :
- Remise à zéro automatique de la base de données avant et après chaque suite de tests via des hooks (`before`, `beforeEach`, `after`).
- Traitement dynamique des erreurs avec logs explicites dans la console en cas de régression.

---

### Prise en main & Commandes

#### 1. Démarrage rapide du backend

Un `Makefile` est mis à disposition à la racine pour automatiser l'installation, le lancement des conteneurs et les migrations.

```bash
# Installe les dépendances, génère le client Prisma et lance PostgreSQL
make

# Exécute les migrations Prisma sur la base de données
make migrate

# Lance PostgreSQL et le backend en mode développement
make dev

```

Le backend Express & Socket.io est accessible sur :

```text
http://localhost:3000 (ou http://0.0.0.0:3000)

```

#### 2. Application mobile & Web (`Expo`)

Lors du premier lancement :

```bash
cd mobile
npm install

```

##### Démarrage sous WSL2 / Windows (Recommandé)

En environnement WSL2, exécutez la redirection de ports ADB vers Windows dans un terminal puis démarrez Expo :

```bash
# Redirection des ports ADB pour l'émulateur Android (si applicable)
/mnt/c/Users/<VotreUser>/AppData/Local/Android/Sdk/platform-tools/adb.exe reverse tcp:3000 tcp:3000
/mnt/c/Users/<VotreUser>/AppData/Local/Android/Sdk/platform-tools/adb.exe reverse tcp:8081 tcp:8081

# Cette commande peut être nécessaire sous WSL2 (à run dans le powershell windows en tant qu'admin)
New-NetFirewallRule -DisplayName "Expo Ngrok WSL2" -Direction Inbound -Protocol TCP -Action Allow

# Lancement d'Expo avec nettoyage du cache
cd mobile
REACT_NATIVE_PACKAGER_HOSTNAME=localhost npx expo start --host lan -c

```

- Appuyez sur **`w`** pour ouvrir l'application dans votre navigateur Web (`http://localhost:8081`).
- Appuyez sur **`a`** pour lancer l'application dans l'émulateur Android.

##### Démarrage sur appareil mobile physique (Wi-Fi LAN)

Pour tester directement sur un smartphone via l'application **Expo Go**, spécifiez l'IP Wi-Fi de votre machine hôte Windows :

```bash
REACT_NATIVE_PACKAGER_HOSTNAME=<VOTRE_IP_WIFI_WINDOWS> npx expo start --host lan -c

```

##### Démarrage via Tunnel (Contournement des blocages réseau)

Si vous rencontrez des problèmes d'accès réseau entre WSL2 et votre mobile/émulateur :

```bash
npm start # execute npx expo start --tunnel -c

```

#### 3. Execution simultanée

Pour le moment, le backend et l'application mobile doivent être lancés dans **deux terminaux séparés** :

```text
Terminal 1 : make dev
Terminal 2 : cd mobile && npm start

```

#### Commandes utiles (`Makefile`)

| Commande                   | Action                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------- |
| `make all`                 | Installe les packages Node.js, génère le client Prisma et démarre le conteneur Docker. |
| `make up`                  | Démarre la base de données PostgreSQL en arrière-plan.                                 |
| `make migrate`             | S'assure que la DB tourne, applique les migrations et régénère les types Prisma.       |
| `make dev`                 | Démarre PostgreSQL puis lance le backend en mode développement.                        |
| `make logs`                | Affiche les logs du conteneur Docker en temps réel.                                    |
| `make down` / `make clean` | Arrête et supprime les conteneurs Docker.                                              |
| `make re`                  | Nettoie les conteneurs et relance toute la procédure d'initialisation.                 |

### Exécution des tests

Pour lancer la suite de tests automatisée (vérification du schéma, des contraintes d'unicité et des suppressions en cascade) :

```bash
cd backend
npm test

```

> **Note :** La base de données PostgreSQL doit être lancée (`make up`) avant d'exécuter les tests.
