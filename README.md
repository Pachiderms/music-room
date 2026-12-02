# music-room

## Architecture & Stack Technique

**Music Room** est une application full-stack de création et de gestion de playlists collaboratives en temps réel.

- **Backend** : Node.js 22, TypeScript, Express, Socket.IO.
- **Base de données** : PostgreSQL sous Docker.
- **ORM** : Prisma 7 avec `@prisma/adapter-pg`.
- **Mobile / Web** : React Native, TypeScript, Expo.
- **Authentification** : JWT, bcrypt, vérification e-mail, reset password, Google Sign-In.
- **Musique** : API Deezer.
- **E-mails en développement** : Mailpit.

Architecture backend :

```text
Routes
  ↓
Controllers
  ↓
Services
  ↓
Prisma
  ↓
PostgreSQL
```

---

## Architecture de la Base de Données & ORM

La base PostgreSQL est gérée avec **Prisma 7**.

### Modèles principaux

- **`User`** : comptes utilisateurs, mot de passe, vérification e-mail et comptes sociaux.
- **`MusicTrack`** : métadonnées des morceaux récupérés depuis Deezer.
- **`Playlist`** : playlists publiques ou privées avec un propriétaire.
- **`PlaylistMember`** : membres et rôles (`OWNER`, `COLLABORATOR`, `VOTER`).
- **`PlaylistItem`** : morceaux présents dans une playlist avec leur position.
- **`MusicTrackVote`** : votes des utilisateurs sur les morceaux.
- **`EmailVerificationToken`** : tokens de vérification d'e-mail.
- **`PasswordResetToken`** : tokens de reset password.
- **`SocialAccount`** : liaison d'un compte Music Room avec Google.

### Contraintes principales

- E-mails uniques.
- Morceaux uniques par `providerId` + `provider`.
- Double vote sur une même piste bloqué.
- Suppressions en cascade sur les relations nécessaires.
- Mots de passe hashés avec `bcrypt`.
- Tokens de vérification/reset stockés sous forme de hash SHA-256.

---

## Fonctionnalités Clés & Temps Réel

### Authentification

- Inscription e-mail / mot de passe.
- Connexion avec JWT.
- Session persistante côté application.
- Vérification e-mail obligatoire.
- Mot de passe oublié et réinitialisation.
- Google Sign-In configuré pour Android/iOS.

En développement, les e-mails sont récupérés dans Mailpit :

```text
http://localhost:8025
```

### Recherche de morceaux

La recherche passe par le backend puis l'API Deezer :

```text
Mobile
  ↓
Backend
  ↓
Deezer API
```

Les morceaux sont enregistrés en base lorsqu'ils sont ajoutés à une playlist.

### Permissions des playlists

Les playlists peuvent être publiques ou privées.

Trois niveaux de permissions sont utilisés :

```text
OWNER
COLLABORATOR
VOTER
```

- `OWNER` : contrôle complet de la playlist et gestion des membres.
- `COLLABORATOR` : peut consulter, modifier les morceaux et voter.
- `VOTER` : peut consulter et voter, mais ne peut pas modifier la playlist.

Les playlists privées sont accessibles uniquement au propriétaire et aux membres autorisés.

Les permissions sont vérifiées côté backend pour les requêtes REST et les connexions Socket.IO.

### Collaboration temps réel

Socket.IO synchronise les changements entre les clients connectés à une playlist.

Les connexions Socket.IO sont authentifiées avec le JWT de l'utilisateur avant l'accès aux rooms.

Événements principaux :

```text
track_added
track_removed
add_vote_to_track
remove_vote_from_track
track_reordered
```

Les clients autorisés rejoignent une room :

```text
playlist:<playlistId>
```

Le backend reste la source de vérité : les modifications passent par l'API REST puis sont diffusées avec Socket.IO.

### Multi-plateforme

URL backend par défaut :

```text
Web              → http://localhost:3000
Android Emulator → http://10.0.2.2:3000
iOS Simulator    → http://localhost:3000
```

L'adresse peut être remplacée avec :

```env
EXPO_PUBLIC_API_URL=http://localhost:3000
```

---

## Documentation de l'API

Backend lancé : `http://localhost:3000/api/docs`. Événements Socket.IO et choix techniques : [`docs/api.md`](docs/api.md).

## Journal des actions

Chaque requête REST et chaque événement Socket.IO écrit une ligne JSON sur la sortie standard du backend (`docker compose logs -f backend`), avec la plateforme, l'appareil et la version de l'application envoyés par le mobile (`X-Client-Platform`, `X-Client-Device`, `X-Client-App-Version`), l'utilisateur, la route, le statut et la durée. Les mots de passe, jetons, corps de requête et query strings n'y figurent jamais.

Exemple :

```json
{"time":"2026-11-30T17:00:00.000Z","type":"http","level":"info","requestId":"…","method":"GET","route":"/api/playlists/:id","status":200,"durationMs":12,"userId":"…","ip":"::1","client":{"platform":"android","device":"Pixel 8","appVersion":"1.0.0"}}
```

---

## Suite de Tests & Validation

Les tests backend utilisent le test runner natif de Node.js : `node:test`.

Ils couvrent notamment :

- création des modèles principaux ;
- unicité des e-mails ;
- prévention des doublons de morceaux ;
- votes et réordonnancement ;
- suppression en cascade ;
- votes simultanés ;
- tentatives de double vote concurrent ;
- permissions des playlists privées ;
- rôles `OWNER`, `COLLABORATOR` et `VOTER` ;
- autorisation d'ajout de morceaux selon le rôle ;
- autorisation de vote selon le rôle.

Les permissions ont également été testées manuellement avec plusieurs comptes afin de vérifier les accès REST et Socket.IO.

> Les tests nettoient actuellement la base configurée dans `backend/.env`. Une base dédiée aux tests sera ajoutée plus tard.

---

## Prise en main & Commandes

### 1. Variables d'environnement

Créer les fichiers locaux avec des secrets aléatoires (`make install`, `make dev`, `make test` et `make all` le font déjà) :

```bash
make env
```

`.env`, `backend/.env` et `mobile/.env` sont créés à partir des `.env.example`, sans écraser un fichier existant. Les vrais `.env` ne doivent jamais être commités : seuls les `.env.example`, à valeurs factices, sont versionnés.

> Si vous aviez une base créée avec l'ancien `docker-compose.yml` (utilisateur `root`), lancez `make clean` une fois : le mot de passe de la base est désormais généré et ne s'applique qu'à un volume neuf.

---

### 2. Installation

```bash
make install
```

Installe les dépendances backend/mobile et génère Prisma.

---

### 3. Développement

Terminal 1 :

```bash
make dev
```

Démarre PostgreSQL + Mailpit puis le backend avec hot reload.

Terminal 2 :

```bash
cd mobile
npm run web
```

Accès principaux :

```text
Backend : http://localhost:3000
Web     : http://localhost:8081
Mailpit : http://localhost:8025
```

---

### 4. Commandes utiles

| Commande | Action |
| --- | --- |
| `make install` | Installe les dépendances et génère Prisma. |
| `make dev` | Lance PostgreSQL, Mailpit et le backend en développement. |
| `make all` | Lance la stack complète avec le backend Docker et le Web. |
| `make migrate` | Applique une migration Prisma de développement. |
| `make test` | Lance les tests backend. |
| `make clean` | Arrête les conteneurs Docker. |
| `make fclean` | Supprime conteneurs, volumes et fichiers générés. |
| `make re` | Repart complètement de zéro. |

---

### 5. Tests

```bash
make test
```

ou :

```bash
cd backend
npm test
```

---

## État actuel

Déjà fonctionnel :

- auth e-mail / mot de passe ;
- vérification e-mail ;
- reset password ;
- Google configuré côté mobile natif ;
- recherche Deezer ;
- playlists ;
- ajout / suppression de morceaux ;
- votes ;
- réordonnancement ;
- temps réel Socket.IO ;
- tests de concurrence.

Prochaine étape principale :

- permissions des playlists privées ;
- rôles `OWNER`, `COLLABORATOR`, `VOTER` ;
- autorisation Socket.IO.
