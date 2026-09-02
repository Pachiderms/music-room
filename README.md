# music-room

## Architecture de la Base de Données & ORM

La couche d'accès aux données de l'application s'appuie sur une base de données relationnelle **PostgreSQL** gérée via l'ORM **Prisma 7**.

#### Modèles de données implémentés

- **`User`** : Gestion des comptes utilisateurs (inscriptions e-mail/mot de passe, réseaux sociaux, localisation).
- **`MusicTrack`** : Stockage des métadonnées des morceaux issus de services externes (Spotify, Deezer, etc.) pour éviter la duplication des fichiers audio.
- **`Playlist`** : Structure centrale gérant les playlists (publiques ou privées) et leur créateur.
- **`PlaylistMember`** : Table d'association gérant les collaborateurs et les droits d'accès/rôles (`OWNER`, `COLLABORATOR`, `VOTER`) au sein d'une playlist.
- **`PlaylistItem`** : Représentation d'une piste au sein d'une playlist, incluant son ordre de passage (`position`) et l'utilisateur qui l'a ajoutée.
- **`MusicTrackVote`** : Système de suivi des votes en temps réel sur les pistes des playlists.

#### Contraintes & Sécurité appliquées

- **Strict Typage via Enums** : Utilisation d'enums natifs (`PlaylistMemberRole`, `Provider`) pour éviter toute corruption de données.
- **Prévention du multi-vote** : Contrainte d'unicité `@@unique([itemId, userId])` pour garantir qu'un utilisateur ne vote qu'une seule fois par morceau dans une playlist.
- **Intégrité référentielle** : Suppressions en cascade (`onDelete: Cascade`) configurées sur les playlists pour nettoyer automatiquement les items et votes associés lors de la suppression.
- **Driver Adapter Moderne** : Intégration de `@prisma/adapter-pg` avec `pg.Pool` pour des requêtes PostgreSQL ultra-performantes.

---

### Suite de Tests & Validation

Une suite complète de tests automatisés a été implémentée avec le test runner natif de Node.js (`node:test`) pour valider la robustesse de la base :

- **Tests d'intégration CRUD** : Validation de la création et du comptage sur chaque modèle.
- **Tests des cas aux limites (*Edge Cases*)** :
  - Échec attendu lors des tentatives de doublons d'e-mails (Erreur Prisma `P2002`).
  - Blocage effectif du double vote par utilisateur sur une même piste.
  - Vérification de la suppression en cascade de l'arborescence lors de la suppression d'une playlist.
- **Traçabilité & Nettoyage** :
  - Remise à zéro automatique de la base de données avant et après chaque suite de tests via des hooks (`before`, `beforeEach`, `after`).
  - Traitement dynamique des erreurs avec logs explicites dans la console en cas de régression.

---

### Prise en main & Commandes (`Makefile`)

Un `Makefile` est mis à disposition à la racine pour automatiser l'installation, le lancement des conteneurs et les migrations.

#### Démarrage rapide du backend

```bash
# Installe les dépendances, génère le client Prisma et lance PostgreSQL
make

# Exécute les migrations Prisma sur la base de données
make migrate

# Lance PostgreSQL et le backend en mode développement
make dev
```

Le backend est actuellement accessible sur :

```text
http://localhost:3000
```

#### Application mobile (`Expo`)

L'application mobile est développée avec **React Native**, **TypeScript** et **Expo**.

Lors du premier lancement :

```bash
cd mobile
npm install
```

Pour lancer l'application dans le navigateur pendant le développement :

```bash
npm run web
```

Il est aussi possible de lancer Expo directement avec :

```bash
npx expo start --web
```

Pour démarrer le serveur de développement Expo et utiliser un appareil mobile :

```bash
npm start
```

Pour le moment, le backend et l'application mobile doivent être lancés dans **deux terminaux séparés** :

```text
Terminal 1 : make dev
Terminal 2 : cd mobile && npm run web
```

#### Commandes utiles

| Commande | Action |
| --- | --- |
| `make all` | Installe les packages Node.js, génère le client Prisma et démarre le conteneur Docker. |
| `make up` | Démarre la base de données PostgreSQL en arrière-plan. |
| `make migrate` | S'assure que la DB tourne, applique les migrations et régénère les types Prisma. |
| `make dev` | Démarre PostgreSQL puis lance le backend en mode développement. |
| `make logs` | Affiche les logs du conteneur Docker en temps réel. |
| `make down` / `make clean` | Arrête et supprime les conteneurs Docker. |
| `make re` | Nettoie les conteneurs et relance toute la procédure d'initialisation. |

### 🧪 Exécution des tests

Pour lancer la suite de tests automatisée (vérification du schéma, des contraintes d'unicité et des suppressions en cascade) :

```bash
cd backend
npm test
```

> **Note :** La base de données PostgreSQL doit être lancée (`make up`) avant d'exécuter les tests.

---
