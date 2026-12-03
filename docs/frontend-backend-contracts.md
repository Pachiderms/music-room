# Contrats frontend ↔ back-end proposés

Ce document décrit **ce que le mobile attend du back-end** pour les fonctions qui n'existent pas encore. Ce sont des **propositions à relire par l'équipe** : le mobile ne les impose pas, il peut s'adapter. Rien ici n'est implémenté côté back-end.

Principes côté mobile :

- Chaque fonction concernée est **éteinte par défaut** : l'écran affiche « UNAVAILABLE » et **n'appelle pas** la route. On l'allume avec `EXPO_PUBLIC_FEATURES` dans `mobile/.env` (liste séparée par des virgules) une fois la route livrée : `reorder`, `discovery`, `profile`, `friends`, `events`, `googleLink`. Le lecteur audio n'a pas de drapeau : il joue dès qu'un morceau porte une `previewUrl`.
- Aucune réponse n'est inventée : en cas d'erreur, le message du back-end (`{ "error": "..." }`) est affiché tel quel.
- Le back-end reste seul juge des droits ; le mobile ne fait que masquer des boutons.

Conventions supposées (identiques à l'existant) : préfixe `/api`, JSON, en-tête `Authorization: Bearer <jwt>`, erreurs `{ "error": string, "details"?: [...] }`, codes 400 / 401 / 403 / 404 / 409. Le mobile envoie déjà `X-Client-Platform`, `X-Client-Device`, `X-Client-App-Version` (et `auth.client` sur Socket.IO).

Fichiers du mobile concernés : `mobile/src/services/endpoints.ts` (routes), `mobile/src/types.ts` (formes), `mobile/src/features.ts` (drapeaux).

---

## 1. `previewUrl` : extrait audio (option A retenue par l'équipe)

| | |
| --- | --- |
| Fonction mobile | Lecteur : lecture, pause, précédent / suivant, seek, enchaînement automatique (`PlayerContext`) |
| Drapeau | aucun (actif dès que `track.previewUrl` est renseignée) |
| Statut mobile | **Fait**, testé avec un serveur simulé (voir `docs/avancement.md`) |

**Contrat** : tout objet « morceau » renvoyé par l'API porte un champ `previewUrl: string | null`.

- Où : `track` des lignes de `GET /api/playlists/:id`, réponse de `POST /api/playlists/:id/items`, `track` de l'événement Socket.IO `track_added`, réponse du vote / de la réorganisation, et résultats de `GET /api/tracks/search`.
- Valeur : URL **https** d'un extrait lisible directement par un lecteur audio (Deezer : champ `preview`, MP3 de 30 s). `null` si Deezer n'en fournit pas.
- Le mobile **n'appelle jamais Deezer**. Il ne simule rien : sans `previewUrl`, le morceau est affiché « NO AUDIO » et sauté à l'enchaînement automatique.
- Stockage : colonne `previewUrl String?` sur `MusicTrack` (+ migration), alimentée à l'ajout. Validation : https uniquement, longueur bornée, domaine Deezer de préférence (liste blanche).
- **Expiration** : les URL d'extrait Deezer sont signées et peuvent expirer. Si la lecture échoue, le mobile refait **une seule** fois `GET /api/playlists/:id` pour récupérer une URL fraîche, puis affiche « THE AUDIO SOURCE COULD NOT BE PLAYED ». Le back-end devrait donc rafraîchir `previewUrl` (via `providerId`) quand elle est périmée, ou à la lecture de la playlist. *À vérifier par l'équipe : durée de validité réelle des URL Deezer.*
- Le mobile n'attend aucun événement Socket.IO nouveau pour cela.

Cas limites : `previewUrl` absente (anciens morceaux en base) → traitée comme `null` ; URL qui répond 403 / 404 → erreur de lecture, pas de plantage ; morceau retiré pendant la lecture → le mobile continue le morceau en cours puis enchaîne selon la file à jour.

---

## 2. Déplacer un morceau

| | |
| --- | --- |
| Fonction mobile | Music Playlist Editor : monter / descendre un morceau en mode EDIT (`RoomScreen`, `TrackRow`) |
| Drapeau | `reorder` |
| Exigence du sujet | « Move a track » (V.2, Playlist Editor) |

```
PATCH /api/playlists/:id/items/:itemId/position
Authorization: Bearer <jwt>
{ "position": 2 }          // entier ≥ 1, 1 = en tête
→ 200 { "items": [PlaylistItem, ...] }   // liste COMPLÈTE, triée par position, positions renumérotées 1..n
```

- Permissions : propriétaire et `COLLABORATOR`, ou tout le monde si la playlist est publique et modifiable (mêmes règles que l'ajout de morceau). `VOTER` et visiteurs : 403.
- Erreurs : 400 position hors bornes, 403 droits, 404 ligne introuvable. Le mobile affiche le message tel quel.
- Socket.IO : diffuser `track_reordered { playlistId, items }` (déjà géré par le mobile, identique au vote).
- Concurrence : transaction avec verrou sur la playlist, renumération continue. Deux déplacements simultanés doivent donner un ordre cohérent (le dernier validé gagne) ; le mobile applique toujours la liste renvoyée.
- **Décision à prendre par l'équipe** : aujourd'hui un vote réécrit toutes les positions (classement par nombre de votes). Un déplacement manuel sera donc écrasé au vote suivant. Il faut trancher : ordre manuel *puis* votes qui ne réordonnent que les égalités, ou playlist « éditeur » (ordre manuel) distincte d'un événement « vote » (ordre par votes). Le mobile s'adapte dans les deux cas, il applique la liste du serveur.
- Le mobile calcule la position cible comme celle du voisin (`movedPosition`) : monter = position du morceau précédent, descendre = position du suivant.

---

## 3. Découverte des playlists et événements publics

| | |
| --- | --- |
| Fonction mobile | écran DISCOVER (liste paginée, ouverture dans Room) |
| Drapeau | `discovery` |

```
GET /api/playlists/discover?cursor=<opaque>&limit=20
→ 200 { "items": [{ id, title, isPublic, createdAt, type?, license?, ... }], "nextCursor": string | null }
```

- Renvoie les playlists / événements **publics** et ceux auxquels l'utilisateur est invité ou membre (hors siens, déjà dans `/users/playlists`).
- Pagination **par curseur** (pas d'`offset`), index sur `(createdAt, id)`, `limit` ≤ 50.
- Une playlist privée ne doit jamais apparaître sans invitation. L'ouverture reste `GET /api/playlists/:id` (déjà existant, `role: null` pour un visiteur).
- Idéalement : paramètre `q` (titre) plus tard ; non utilisé par le mobile.

---

## 4. Événements à vote restreint (licences, lieu, plage horaire)

| | |
| --- | --- |
| Fonction mobile | création d'événement, affichage dans la Room, vote avec position |
| Drapeau | `events` |
| Exigence du sujet | Music Track Vote : visibilité, licence « invités », licence lieu + plage horaire |

Champs ajoutés à `Playlist` (création, mise à jour, `GET /playlists/:id`, listes) :

| Champ | Type | Sens |
| --- | --- | --- |
| `type` | `"PLAYLIST"` \| `"EVENT"` | défaut `"PLAYLIST"` |
| `license` | `"EVERYONE"` \| `"INVITED"` \| `"GEO_TIME"` | qui peut voter (défaut `"EVERYONE"`) |
| `startsAt`, `endsAt` | ISO 8601, UTC | fenêtre de vote, obligatoires si `GEO_TIME`, `endsAt > startsAt` |
| `latitude`, `longitude` | nombres (−90..90, −180..180) | centre de la zone, obligatoires si `GEO_TIME` |
| `radiusMeters` | entier 10..50 000 | rayon de la zone, obligatoire si `GEO_TIME` |

```
POST /api/playlists
{ "title", "isPublic", "type": "EVENT", "license": "GEO_TIME",
  "startsAt": "2026-12-24T19:00:00.000Z", "endsAt": "2026-12-24T22:30:00.000Z",
  "latitude": 48.8566, "longitude": 2.3522, "radiusMeters": 200 }
→ 201 PlaylistSummary (avec les champs ci-dessus)
```

Le mobile n'envoie les champs de lieu / horaire que pour `GEO_TIME`, et n'envoie `type: "EVENT"` que pour un événement.

**Vote avec position** (le téléphone fournit sa position, le back-end décide) :

```
POST /api/playlists/:id/items/:itemId/vote
{ "latitude": 48.857, "longitude": 2.352 }     // corps vide pour les autres licences
→ 200 { "items": [...] }   (comme aujourd'hui)
→ 403 { "error": "Vote hors de la zone de l'événement." }
→ 403 { "error": "Le vote n'est pas ouvert (fenêtre horaire)." }
→ 403 { "error": "Réservé aux invités." }        // license INVITED sans invitation
→ 400 { "error": "Position requise." }            // GEO_TIME sans coordonnées
```

- Le back-end calcule la distance (formule de haversine ou PostGIS) et compare à l'heure **serveur** ; le mobile ne fait aucun contrôle de droit (il vérifie seulement la cohérence du formulaire : `lib/events.ts`).
- Les coordonnées de l'utilisateur **ne doivent pas être stockées** ni journalisées en clair (donnée personnelle) ; le journal des actions garde seulement route et statut.
- Le mobile demande l'autorisation de localisation **au premier vote / à la première utilisation du lieu**, jamais au lancement, et affiche « Autorisation de localisation refusée » si elle est refusée.
- Permissions d'édition par invitation : même idée avec un champ `editLicense` (`"EVERYONE"` \| `"INVITED"`) sur la playlist ; le mobile n'a pas d'écran pour l'instant (rien à brancher tant que la décision n'est pas prise).
- Socket.IO : `playlist_updated { playlistId, ...champs }` quand le propriétaire change licence / fenêtre / visibilité (facultatif ; le mobile recharge de toute façon à la reconnexion).
- Invitations : les rôles `COLLABORATOR` / `VOTER` existants (`POST /playlists/:id/members`) tiennent lieu d'invitation ; pour `INVITED`, seul un membre peut voter. Pas de flux « accepter l'invitation » côté mobile aujourd'hui.

---

## 5. Profil et préférences musicales

| | |
| --- | --- |
| Fonction mobile | écran PROFILE (3 zones d'information + genres) |
| Drapeau | `profile` |
| Exigence du sujet | informations publiques, réservées aux amis, privées, préférences musicales |

```
GET /api/users/me/profile
→ 200 { "publicInfo": string, "friendsInfo": string, "privateInfo": string, "musicPreferences": string[] }

PUT /api/users/me/profile            // remplace tout
{ "publicInfo": "...", "friendsInfo": "...", "privateInfo": "...", "musicPreferences": ["jazz", "rock"] }
→ 200 (même forme, valeurs normalisées par le serveur)

GET /api/users/:id/profile           // pour afficher un autre utilisateur
→ 200 { "id", "name", "publicInfo", "friendsInfo"?, "musicPreferences" }
```

- Bornes : chaque texte ≤ 500 caractères, ≤ 20 genres de ≤ 40 caractères (le mobile applique les mêmes bornes : `lib/profile.ts`).
- **Visibilité appliquée côté serveur** : `friendsInfo` seulement pour un ami accepté ; `privateInfo` jamais pour un autre utilisateur ; l'e-mail n'est jamais exposé. Test de sécurité attendu : un tiers ne reçoit jamais `friendsInfo` ni `privateInfo`.
- Le mobile n'affiche pas encore le profil d'un autre utilisateur (aucune liste d'utilisateurs ne le propose).

---

## 6. Amis

| | |
| --- | --- |
| Fonction mobile | écran FRIENDS (demandes reçues / envoyées, liste, ajout par e-mail) |
| Drapeau | `friends` |

```
GET    /api/friends                        → { "friends": [User], "incoming": [Request], "outgoing": [Request] }
POST   /api/friends/requests  { "email" }  → 201     // 404 générique si l'e-mail est inconnu (ne pas révéler l'existence)
POST   /api/friends/requests/:id/accept    → 204     // seulement par le destinataire
DELETE /api/friends/requests/:id           → 204     // refuser (destinataire) ou annuler (expéditeur)
DELETE /api/friends/:userId                → 204
// User    = { id, name, email }      Request = { id, from: User, to: User }
```

- Contraintes : une seule relation par paire (unicité normalisée `(min, max)`), pas d'auto-demande (400), pas de doublon (409).
- Les e-mails ne sont montrés qu'entre amis / destinataires d'une demande.
- Le mobile recharge `GET /api/friends` après chaque action : le serveur est la référence.

---

## 7. Rattacher un compte Google

| | |
| --- | --- |
| Fonction mobile | ACCOUNT → « LINK GOOGLE ACCOUNT » (mobile natif seulement) |
| Drapeau | `googleLink` |

```
POST /api/auth/google/link        (authentifié)
{ "idToken": "<jeton Google>" }
→ 204
→ 409 { "error": "Ce compte Google est déjà lié à un autre utilisateur." }
→ 400 / 401 jeton Google invalide
```

- Le serveur vérifie le jeton (même vérification que `/auth/google`) et crée la ligne `SocialAccount`. Aujourd'hui `/auth/google` répond « Google account must be linked first » sans offrir de route de liaison.
- Le bouton web reste absent (pas de connexion Google sur le web, voir `docs/avancement.md`).

---

## 8. Corrections de l'existant utiles au mobile

| Sujet | Problème constaté | Proposition |
| --- | --- | --- |
| Lien de validation e-mail | codé en dur `http://localhost:3000/api/auth/verify-email?token=…` (`emailService`) : inutilisable depuis un téléphone | variable `APP_URL` / lien profond `…/verify-email?token=` ; le mobile gère déjà la route `VerifyEmail` (lien ou saisie manuelle du jeton) |
| Renvoi du lien | aucune route | `POST /api/auth/resend-verification { email }` (réponse identique que le compte existe ou non, limitée en débit) |
| Lien de réinitialisation | codé en dur sur `localhost:8081` | même variable d'adresse |
| Santé du serveur | le réglage d'adresse du mobile reconnaît le back-end par le 404 JSON `{ "error": "Route introuvable." }` | `GET /api/health → 200 { "status": "ok" }` ; le mobile s'y adaptera dans `services/backendCheck.ts` |
| Données de morceau | `album` / `coverImageUrl` refusés à `null` à l'ajout (`POST /items`), alors que l'API les renvoie à `null` | accepter `null` ou documenter « champ à omettre » |
| Membres | `GET /playlists/:id/members` réservé au propriétaire | exposer la liste des membres (sans e-mails) à tout membre pour afficher « qui contribue » |
| Votants | noms des votants non disponibles | `votes: [{ userId, name }]` si l'équipe souhaite afficher qui a voté |

---

## 9. Non couvert

**Music Control Delegation** (appareils, délégation de contrôle) n'est pas dans le périmètre choisi (Music Track Vote + Music Playlist Editor) : aucun contrat proposé.

## 10. Récapitulatif pour l'équipe back-end

| # | Besoin | Route(s) | Drapeau mobile |
| --- | --- | --- | --- |
| 1 | `previewUrl` | champ des morceaux + migration | — |
| 2 | Déplacer un morceau | `PATCH /playlists/:id/items/:itemId/position` | `reorder` |
| 3 | Découverte | `GET /playlists/discover` | `discovery` |
| 4 | Événements GEO_TIME / INVITED | champs de playlist + corps du vote | `events` |
| 5 | Profil | `GET/PUT /users/me/profile`, `GET /users/:id/profile` | `profile` |
| 6 | Amis | `/friends…` | `friends` |
| 7 | Lien Google | `POST /auth/google/link` | `googleLink` |
| 8 | Liens d'e-mail, renvoi, santé, `null` acceptés | voir §8 | — |
