// Spécification OpenAPI de l'API REST (rédigée avec l'IA, voir docs/avancement.md).
// Les entrées sont générées depuis les schémas zod qui valident réellement les requêtes ;
// les réponses sont décrites à la main et vérifiées par test/openapi.ts.
import { z } from 'zod';
import { schemas } from './validation';

type Json = Record<string, any>;

const toSchema = (s: z.ZodType): Json => {
  const { $schema, ...rest } = z.toJSONSchema(s, { io: 'input' }) as Json;
  return rest;
};

const str = { type: 'string' };
const bool = { type: 'boolean' };
const int = { type: 'integer' };
const uuid = { type: 'string', format: 'uuid' };
const date = { type: 'string', format: 'date-time' };
const nullable = (type: string) => ({ type: [type, 'null'] });
const ref = (name: string): Json => ({ $ref: `#/components/schemas/${name}` });
const list = (items: Json) => ({ type: 'array', items });
// Toutes les propriétés sont obligatoires, sauf celles listées dans `optional`.
const obj = (properties: Json, optional: string[] = []) => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
});

const role = { type: 'string', enum: ['OWNER', 'COLLABORATOR', 'VOTER'] };
const userRef = obj({ id: uuid, name: str, email: str });

const components = {
  Error: obj(
    {
      error: str,
      details: list(obj({ in: str, path: str, message: str })),
      success: bool,
    },
    ['details', 'success'],
  ),
  Message: obj({ message: str }),
  User: obj({ id: uuid, email: str, emailVerified: bool, name: str, createdAt: date }),
  Session: obj({ token: str, user: ref('User') }),
  Playlist: obj({ id: uuid, title: str, isPublic: bool, ownerId: uuid, createdAt: date }),
  PlaylistSummary: obj({ id: uuid, title: str, isPublic: bool, createdAt: date }),
  Track: obj({
    id: uuid,
    title: str,
    artist: str,
    album: nullable('string'),
    duration: int,
    provider: str,
    providerId: str,
    url: str,
    coverImageUrl: nullable('string'),
    createdAt: date,
  }),
  Vote: obj({ id: uuid, itemId: uuid, userId: uuid, playlistId: uuid, createdAt: date }),
  Item: obj(
    {
      id: uuid,
      playlistId: uuid,
      trackId: uuid,
      position: int,
      addedById: uuid,
      createdAt: date,
      track: ref('Track'),
      votes: list(ref('Vote')),
    },
    ['votes'],
  ),
  PlaylistDetail: {
    allOf: [
      ref('Playlist'),
      obj({
        items: list(ref('Item')),
        role: { type: ['string', 'null'], enum: [...role.enum, null] },
      }),
    ],
  },
  Member: obj({ id: uuid, playlistId: uuid, userId: uuid, role, joinedAt: date }),
  MemberList: obj({
    owner: userRef,
    members: list(obj({ id: uuid, role, joinedAt: date, user: userRef })),
  }),
  VoteResult: obj({ success: bool, items: list(ref('Item')) }),
  ExternalTrack: obj(
    {
      title: str,
      artist: str,
      album: str,
      duration: int,
      provider: str,
      providerId: str,
      url: str,
      coverImageUrl: str,
    },
    ['coverImageUrl'],
  ),
};

const errorTexts: Record<number, string> = {
  400: 'Requête invalide',
  401: 'Authentification absente, invalide, expirée ou révoquée',
  403: 'Action interdite',
  404: 'Ressource introuvable',
  409: 'Conflit',
  413: 'Corps de requête de plus de 100 Ko',
  429: 'Trop de requêtes (voir l’en-tête Retry-After)',
  500: 'Erreur interne',
};

interface Operation {
  tag: string;
  summary: string;
  description?: string;
  auth?: boolean;
  body?: z.ZodType;
  params?: z.ZodObject;
  query?: z.ZodObject;
  ok: [status: number, description: string, schema: Json, contentType?: string];
  errors?: number[];
  // Descriptions plus précises que le texte générique d'un code d'erreur.
  why?: Record<number, string>;
}

function operation(o: Operation): Json {
  const parameters = (['path', 'query'] as const).flatMap((where) => {
    const shape = where === 'path' ? o.params : o.query;
    if (!shape) return [];
    return Object.entries(shape.shape).map(([name, s]) => ({
      name,
      in: where,
      required: true,
      schema: toSchema(s as z.ZodType),
    }));
  });

  // Erreurs communes : limite globale et erreur interne partout, le reste selon l'opération.
  const codes = new Set([429, 500, ...(o.errors ?? [])]);
  if (o.auth) codes.add(401);
  if (o.body || o.params || o.query) codes.add(400);
  if (o.body) codes.add(413);

  const [status, description, schema, contentType = 'application/json'] = o.ok;
  const responses: Json = {
    [status]: { description, content: { [contentType]: { schema } } },
  };
  for (const code of [...codes].sort()) {
    responses[code] = {
      description: o.why?.[code] ?? errorTexts[code],
      content: {
        // La page ouverte depuis l'e-mail de vérification répond en texte.
        [contentType]: { schema: contentType === 'application/json' || code === 429 ? ref('Error') : str },
      },
    };
  }

  return {
    tags: [o.tag],
    summary: o.summary,
    ...(o.description ? { description: o.description } : {}),
    security: o.auth ? [{ bearer: [] }] : [],
    ...(parameters.length ? { parameters } : {}),
    ...(o.body
      ? { requestBody: { required: true, content: { 'application/json': { schema: toSchema(o.body) } } } }
      : {}),
    responses,
  };
}

const AUTH = 'Authentification';
const PLAYLIST = 'Playlists';
const MEMBER = 'Membres';
const VOTE = 'Votes';

const paths: Record<string, Record<string, Operation>> = {
  '/api/auth/register': {
    post: {
      tag: AUTH,
      summary: 'Créer un compte et envoyer l’e-mail de vérification',
      description: 'Limite : 10 par heure et par IP.',
      body: schemas.register,
      ok: [201, 'Compte créé', obj({ id: uuid, email: str, name: str, createdAt: date })],
      errors: [409],
      why: { 409: 'E-mail déjà utilisé' },
    },
  },
  '/api/auth/login': {
    post: {
      tag: AUTH,
      summary: 'Se connecter et obtenir un jeton (valable 1 h)',
      description: 'Limites sur 15 minutes : 5 par compte et IP, 30 par IP.',
      body: schemas.login,
      ok: [200, 'Connecté', ref('Session')],
      errors: [401],
      why: { 401: 'Identifiants incorrects ou e-mail non vérifié' },
    },
  },
  '/api/auth/logout': {
    post: {
      tag: AUTH,
      summary: 'Révoquer tous les jetons de l’utilisateur',
      auth: true,
      ok: [200, 'Sessions révoquées', ref('Message')],
    },
  },
  '/api/auth/verify-email': {
    post: {
      tag: AUTH,
      summary: 'Vérifier l’adresse e-mail',
      description: 'Limite : 20 par heure et par IP.',
      body: schemas.verifyEmail,
      ok: [200, 'E-mail vérifié', ref('Message')],
      why: { 400: 'Requête, jeton invalide ou expiré' },
    },
    get: {
      tag: AUTH,
      summary: 'Vérifier l’adresse depuis le lien reçu par e-mail',
      description: 'Réponse en texte. Limite : 20 par heure et par IP.',
      query: schemas.verifyEmailQuery,
      ok: [200, 'E-mail vérifié', str, 'text/html'],
      why: { 400: 'Jeton absent, invalide ou expiré' },
    },
  },
  '/api/auth/forgot-password': {
    post: {
      tag: AUTH,
      summary: 'Demander un e-mail de réinitialisation',
      description: 'Même réponse que le compte existe ou non. Limites par heure : 3 par compte et IP, 20 par IP.',
      body: schemas.forgotPassword,
      ok: [200, 'Demande prise en compte', ref('Message')],
    },
  },
  '/api/auth/reset-password': {
    post: {
      tag: AUTH,
      summary: 'Changer le mot de passe avec le jeton reçu',
      description: 'Révoque toutes les sessions. Limite : 20 par heure et par IP.',
      body: schemas.resetPassword,
      ok: [200, 'Mot de passe modifié', ref('Message')],
      why: { 400: 'Requête, jeton invalide ou expiré' },
    },
  },
  '/api/auth/google': {
    post: {
      tag: AUTH,
      summary: 'Se connecter ou s’inscrire avec Google',
      description: 'Limite : 20 par 15 minutes et par IP.',
      body: schemas.google,
      ok: [200, 'Connecté', ref('Session')],
      errors: [401, 409],
      why: {
        401: 'Jeton Google refusé',
        409: 'Un compte existe déjà avec cet e-mail et n’est pas lié à Google',
      },
    },
  },
  '/api/tracks/search': {
    get: {
      tag: 'Morceaux',
      summary: 'Rechercher des morceaux sur Deezer (20 au plus)',
      description: 'Limite : 30 par minute et par IP.',
      auth: true,
      query: schemas.search,
      ok: [200, 'Résultats', list(ref('ExternalTrack'))],
    },
  },
  '/api/users/playlists': {
    get: {
      tag: PLAYLIST,
      summary: 'Lister les playlists dont on est propriétaire',
      auth: true,
      ok: [200, 'Playlists', list(ref('PlaylistSummary'))],
    },
    post: {
      tag: PLAYLIST,
      summary: 'Créer une playlist (équivalent de POST /api/playlists)',
      auth: true,
      body: schemas.playlistCreate,
      ok: [201, 'Playlist créée', ref('Playlist')],
      why: { 400: 'Requête invalide ou titre déjà utilisé' },
    },
  },
  '/api/users/playlists/{playlistId}/visibility': {
    patch: {
      tag: PLAYLIST,
      summary: 'Basculer entre public et privé (propriétaire)',
      auth: true,
      params: schemas.playlistParams,
      ok: [200, 'Playlist modifiée', ref('Playlist')],
      errors: [403, 404],
    },
  },
  '/api/playlists': {
    post: {
      tag: PLAYLIST,
      summary: 'Créer une playlist',
      auth: true,
      body: schemas.playlistCreate,
      ok: [201, 'Playlist créée', ref('Playlist')],
      errors: [409],
      why: { 409: 'Titre déjà utilisé' },
    },
  },
  '/api/playlists/{playlistId}': {
    get: {
      tag: PLAYLIST,
      summary: 'Lire une playlist, ses morceaux, ses votes et son propre rôle',
      description: 'Playlist publique, ou membre d’une playlist privée.',
      auth: true,
      params: schemas.playlistParams,
      ok: [200, 'Playlist', ref('PlaylistDetail')],
      errors: [403, 404],
    },
    put: {
      tag: PLAYLIST,
      summary: 'Modifier le titre et la visibilité (propriétaire)',
      auth: true,
      params: schemas.playlistParams,
      body: schemas.playlistUpdate,
      ok: [200, 'Playlist modifiée', ref('Playlist')],
      errors: [403, 404, 409],
      why: { 409: 'Titre déjà utilisé' },
    },
    delete: {
      tag: PLAYLIST,
      summary: 'Supprimer la playlist (propriétaire)',
      auth: true,
      params: schemas.playlistParams,
      ok: [200, 'Playlist supprimée', ref('Message')],
      errors: [403, 404],
    },
  },
  '/api/playlists/{playlistId}/items': {
    post: {
      tag: PLAYLIST,
      summary: 'Ajouter un morceau',
      description:
        'Propriétaire, collaborateur, ou non-membre d’une playlist publique. Pour Deezer, `url` doit ' +
        'correspondre à `providerId`. Diffuse `track_added`.',
      auth: true,
      params: schemas.playlistParams,
      body: schemas.track,
      ok: [201, 'Morceau ajouté', ref('Item')],
      errors: [403, 404, 409],
      why: { 409: 'Morceau déjà dans la playlist' },
    },
  },
  '/api/playlists/{playlistId}/tracks/{trackId}': {
    delete: {
      tag: PLAYLIST,
      summary: 'Retirer un morceau (identifiant du morceau, pas de l’entrée)',
      description: 'Réussit aussi si le morceau n’y était pas. Diffuse `track_removed`.',
      auth: true,
      params: schemas.trackParams,
      ok: [200, 'Morceau retiré', ref('Message')],
      errors: [403, 404],
    },
  },
  '/api/playlists/{playlistId}/items/{itemId}/vote': {
    post: {
      tag: VOTE,
      summary: 'Voter pour une entrée (un vote par utilisateur et par playlist)',
      description:
        'Revoter pour la même entrée retire le vote ; voter ailleurs le déplace. ' +
        'Diffuse `add_vote_to_track` ou `remove_vote_from_track`, puis `track_reordered` si l’ordre change.',
      auth: true,
      params: schemas.itemParams,
      ok: [200, 'Ordre à jour', ref('VoteResult')],
      errors: [403, 404, 409],
      why: { 409: 'Opération simultanée, à réessayer' },
    },
    delete: {
      tag: VOTE,
      summary: 'Retirer son vote',
      description: 'Diffuse `remove_vote_from_track`, puis `track_reordered` si l’ordre change.',
      auth: true,
      params: schemas.itemParams,
      ok: [200, 'Ordre à jour', ref('VoteResult')],
      errors: [403, 404, 409],
      why: { 409: 'Opération simultanée, à réessayer' },
    },
  },
  '/api/playlists/{playlistId}/members': {
    get: {
      tag: MEMBER,
      summary: 'Lister les membres (propriétaire)',
      auth: true,
      params: schemas.playlistParams,
      ok: [200, 'Membres', ref('MemberList')],
      errors: [403, 404],
    },
    post: {
      tag: MEMBER,
      summary: 'Inviter un utilisateur ou changer son rôle (propriétaire)',
      auth: true,
      params: schemas.playlistParams,
      body: schemas.member,
      ok: [200, 'Membre enregistré', ref('Member')],
      errors: [403, 404, 409],
      why: { 400: 'Requête invalide ou propriétaire ajouté comme membre', 404: 'Playlist ou utilisateur introuvable' },
    },
  },
  '/api/playlists/{playlistId}/members/{userId}': {
    delete: {
      tag: MEMBER,
      summary: 'Retirer un membre (propriétaire)',
      auth: true,
      params: schemas.memberParams,
      ok: [200, 'Membre retiré', ref('Message')],
      errors: [403, 404],
    },
  },
};

export function openApiDocument(): Json {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Music Room API',
      version: '1.0.0',
      description:
        'API REST en JSON. Les routes protégées attendent `Authorization: Bearer <jeton>`. ' +
        'Limite globale : 300 requêtes par minute et par IP. En-têtes facultatifs journalisés : ' +
        '`X-Client-Platform`, `X-Client-Device`, `X-Client-App-Version`. ' +
        'Les événements Socket.IO sont décrits dans `docs/api.md`.',
    },
    components: {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      schemas: components,
    },
    paths: Object.fromEntries(
      Object.entries(paths).map(([path, methods]) => [
        path,
        Object.fromEntries(Object.entries(methods).map(([m, o]) => [m, operation(o)])),
      ]),
    ),
  };
}
