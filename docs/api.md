# API de Music Room

> Rédigé avec l'IA, à relire.

## API REST

La référence est la spécification OpenAPI 3.1, servie par le back-end :

- page interactive : `http://localhost:3000/api/docs`
- fichier JSON : `http://localhost:3000/api/openapi.json`

Les entrées sont générées depuis les schémas de validation (`backend/src/validation.ts`). Les réponses sont décrites dans `backend/src/openapi.ts`. `backend/test/openapi.ts` échoue si une route n'est pas documentée.

## Pourquoi REST et JSON

- **REST** : les données sont des ressources (playlists, entrées, membres, votes) et HTTP fournit les verbes, les codes d'erreur et l'en-tête d'authentification. Sans état côté serveur : plusieurs instances restent possibles.
- **JSON** : lu nativement par le mobile et le web en TypeScript, lisible pour le débogage.
- **Socket.IO** en complément : le serveur doit pousser les changements aux clients.
- Écartés : GraphQL (limitation de débit et permissions plus complexes à contrôler pour peu de ressources), gRPC (peu adapté au navigateur sans proxy).

## Événements Socket.IO

Connexion à l'adresse du back-end avec `auth: { token, client? }`, où `token` est le JWT et `client` vaut `{ platform, device, appVersion }`. Un jeton absent, invalide ou révoqué fait échouer la connexion (`connect_error` : `Authentication required` ou `Invalid token`).

Les écritures passent par l'API REST ; Socket.IO sert à s'abonner et à recevoir.

### Du client vers le serveur

| Événement | Donnée | Effet |
| --- | --- | --- |
| `join_playlist` | `playlistId` (UUID) | S'abonne, si la playlist est visible par l'utilisateur. Sinon `playlist_error`. |
| `leave_playlist` | `playlistId` (UUID) | Se désabonne. |

### Du serveur vers les abonnés d'une playlist

| Événement | Donnée |
| --- | --- |
| `track_added` | `{ playlistId, track }` : `track` est l'entrée créée (schéma `Item`, sans `votes`). |
| `track_removed` | `{ playlistId, trackId }` |
| `add_vote_to_track` | `{ playlistId, itemId, userId }` |
| `remove_vote_from_track` | `{ playlistId, itemId, userId }` |
| `track_reordered` | `{ playlistId, items }` : liste des entrées (schéma `Item`) dans le nouvel ordre. |
| `playlist_error` | `{ error }`, envoyé au seul client concerné. |

Un utilisateur qui perd l'accès (membre retiré, playlist devenue privée) est désabonné sans événement.
