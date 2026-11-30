import { describe, it, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import prisma from '../src/prisma';
import { createApp } from '../src/app';
import { EmailService } from '../src/services/emailService';
import { GoogleAuthService } from '../src/services/googleAuthService';

const PASSWORD = 'mot-de-passe-de-test';
const UUID0 = '00000000-0000-4000-8000-000000000000';

describe('API HTTP : validation, fuites, limitation, sessions, CORS', () => {
  let server: Server;
  let url: string;
  let secondServer: Server;
  let secondUrl: string;

  const listen = async () => {
    const s = createServer(createApp());
    await new Promise<void>((r) => s.listen(0, '127.0.0.1', r));
    return { s, u: `http://127.0.0.1:${(s.address() as AddressInfo).port}` };
  };

  async function call(
    method: string,
    path: string,
    opts: { token?: string; body?: unknown; raw?: string; headers?: Record<string, string>; base?: string } = {},
  ) {
    const res = await fetch((opts.base ?? url) + path, {
      method,
      headers: {
        ...(opts.raw !== undefined || opts.body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
        ...opts.headers,
      },
      body: opts.raw ?? (opts.body !== undefined ? JSON.stringify(opts.body) : undefined),
    });
    const text = await res.text();
    let json: any;
    try { json = JSON.parse(text); } catch { json = undefined; }
    return { status: res.status, headers: res.headers, text, json };
  }

  const tokenOf = (userId: string, v = 0) =>
    jwt.sign({ userId, v }, process.env.JWT_SECRET!, { expiresIn: '1h' });

  async function makeUser(name: string, verified = true) {
    return prisma.user.create({
      data: {
        email: `${name}@api.test`,
        name,
        emailVerified: verified,
        passwordHash: await bcrypt.hash(PASSWORD, 4),
      },
    });
  }

  let sentMails: { to: string; token: string }[];

  before(async () => {
    ({ s: server, u: url } = await listen());
    ({ s: secondServer, u: secondUrl } = await listen());
  });

  after(async () => {
    server.close();
    secondServer.close();
    mock.restoreAll();
    await prisma.rateLimit.deleteMany();
  });

  beforeEach(async () => {
    mock.restoreAll();
    sentMails = [];
    mock.method(EmailService, 'sendVerificationEmail', async (to: string, token: string) => {
      sentMails.push({ to, token });
    });
    mock.method(EmailService, 'sendPasswordResetEmail', async (to: string, token: string) => {
      sentMails.push({ to, token });
    });

    await prisma.rateLimit.deleteMany();
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
    await prisma.user.deleteMany();
  });

  describe('validation des entrées', () => {
    const valid = { email: 'New@Api.Test', password: PASSWORD, name: ' Nouveau ' };

    it('inscription valide : 201, e-mail normalisé, aucun hash renvoyé', async () => {
      const r = await call('POST', '/api/auth/register', { body: valid });
      assert.equal(r.status, 201);
      assert.equal(r.json.email, 'new@api.test');
      assert.equal(r.json.name, 'Nouveau');
      assert.doesNotMatch(r.text, /passwordHash|\$2[aby]\$/);
    });

    for (const [label, body] of [
      ['e-mail invalide', { ...valid, email: 'pas-un-email' }],
      ['mot de passe trop court', { ...valid, password: 'court' }],
      ['mot de passe trop long (> 72)', { ...valid, password: 'x'.repeat(73) }],
      ['nom vide', { ...valid, name: '   ' }],
      ['nom trop long', { ...valid, name: 'n'.repeat(101) }],
      ['mot de passe non textuel', { ...valid, password: 12345678 }],
      ['corps vide', {}],
    ] as const) {
      it(`inscription refusée : ${label}`, async () => {
        const r = await call('POST', '/api/auth/register', { body });
        assert.equal(r.status, 400);
        assert.equal(await prisma.user.count(), 0);
      });
    }

    it('inscription refusée : e-mail déjà utilisé (409)', async () => {
      await call('POST', '/api/auth/register', { body: valid });
      const r = await call('POST', '/api/auth/register', { body: valid });
      assert.equal(r.status, 409);
    });

    it('une injection de type objet dans l\'e-mail est refusée', async () => {
      const r = await call('POST', '/api/auth/login', {
        body: { email: { contains: '' }, password: PASSWORD },
      });
      assert.equal(r.status, 400);
    });

    it('JSON invalide : 400 sans détail interne', async () => {
      const r = await call('POST', '/api/auth/login', { raw: '{"email":' });
      assert.equal(r.status, 400);
      assert.doesNotMatch(r.text, /SyntaxError|at |node_modules/);
    });

    it('corps trop volumineux : 413', async () => {
      const r = await call('POST', '/api/auth/login', {
        body: { email: 'a@b.co', password: 'x'.repeat(200_000) },
      });
      assert.equal(r.status, 413);
    });

    it('route inconnue : 404 JSON', async () => {
      const r = await call('GET', '/api/inconnue');
      assert.equal(r.status, 404);
      assert.ok(r.json.error);
    });

    describe('playlists et morceaux', () => {
      let owner: { id: string };
      let token: string;
      beforeEach(async () => {
        owner = await makeUser('owner');
        token = tokenOf(owner.id);
      });

      it('identifiant de playlist non UUID : 400', async () => {
        const r = await call('GET', '/api/playlists/pas-un-uuid', { token });
        assert.equal(r.status, 400);
      });

      it('titre vide, trop long ou isPublic non booléen : 400', async () => {
        for (const body of [
          { title: '', isPublic: true },
          { title: 'x'.repeat(101), isPublic: true },
          { title: 'ok', isPublic: 'true' },
        ]) {
          const r = await call('POST', '/api/playlists', { token, body });
          assert.equal(r.status, 400, JSON.stringify(body));
        }
        assert.equal(await prisma.playlist.count(), 0);
      });

      it('création valide : 201, propriétaire = jeton (le corps ne peut pas le fixer)', async () => {
        const other = await makeUser('other');
        const r = await call('POST', '/api/playlists', {
          token,
          body: { title: 'Ma playlist', isPublic: false, ownerId: other.id },
        });
        assert.equal(r.status, 201);
        assert.equal(r.json.ownerId, owner.id);
      });

      const track = {
        title: 'T', artist: 'A', album: 'B', duration: 200, provider: 'DEEZER',
        providerId: '123', url: 'https://www.deezer.com/track/123',
      };

      it('morceau : URL non http(s), fournisseur inconnu, durée négative : 400', async () => {
        const p = await prisma.playlist.create({ data: { title: 'P', ownerId: owner.id, isPublic: true } });
        for (const bad of [
          { ...track, url: 'javascript:alert(1)' },
          { ...track, provider: 'MYSPACE' },
          { ...track, duration: -1 },
          { ...track, providerId: '../etc' },
        ]) {
          const r = await call('POST', `/api/playlists/${p.id}/items`, { token, body: bad });
          assert.equal(r.status, 400, JSON.stringify(bad));
        }
        assert.equal(await prisma.musicTrack.count(), 0);
      });

      it('recherche : paramètre q requis et borné', async () => {
        assert.equal((await call('GET', '/api/tracks/search', { token })).status, 400);
        assert.equal((await call('GET', `/api/tracks/search?q=${'x'.repeat(101)}`, { token })).status, 400);
      });

      it('membre : rôle OWNER ou inconnu refusé (400)', async () => {
        const p = await prisma.playlist.create({ data: { title: 'P', ownerId: owner.id } });
        for (const role of ['OWNER', 'ADMIN', 1]) {
          const r = await call('POST', `/api/playlists/${p.id}/members`, {
            token, body: { email: 'x@y.co', role },
          });
          assert.equal(r.status, 400);
        }
      });
    });
  });

  describe('fuites d\'information', () => {
    it('401 sans jeton : aucun objet de debug', async () => {
      const r = await call('GET', '/api/playlists/' + UUID0);
      assert.equal(r.status, 401);
      assert.doesNotMatch(r.text, /debugUserObj/);
    });

    it('jeton valide mais sans userId : 401 sans écho du contenu du jeton', async () => {
      const token = jwt.sign({ secret: 'valeur-sensible' }, process.env.JWT_SECRET!);
      const r = await call('GET', '/api/users/playlists', { token });
      assert.equal(r.status, 401);
      assert.doesNotMatch(r.text, /valeur-sensible|debugUserObj/);
    });

    it('connexion : même réponse pour un compte inconnu et un mauvais mot de passe', async () => {
      await makeUser('known');
      const a = await call('POST', '/api/auth/login', { body: { email: 'known@api.test', password: 'faux-faux-faux' } });
      const b = await call('POST', '/api/auth/login', { body: { email: 'inconnu@api.test', password: 'faux-faux-faux' } });
      assert.equal(a.status, 401);
      assert.equal(b.status, 401);
      assert.deepEqual(a.json, b.json);
    });

    it('connexion : aucun hash dans la réponse', async () => {
      await makeUser('login');
      const r = await call('POST', '/api/auth/login', { body: { email: 'login@api.test', password: PASSWORD } });
      assert.equal(r.status, 200);
      assert.ok(r.json.token);
      assert.doesNotMatch(r.text, /passwordHash|\$2[aby]\$/);
    });

    it('connexion Google : l\'utilisateur renvoyé n\'a ni hash ni champ interne', async () => {
      const u = await makeUser('google');
      await prisma.socialAccount.create({
        data: { userId: u.id, provider: 'GOOGLE', providerAccountId: 'g-123' },
      });
      mock.method(GoogleAuthService, 'verifyToken', async () => ({
        googleId: 'g-123', email: 'google@api.test', name: 'google',
      }));
      const r = await call('POST', '/api/auth/google', { body: { idToken: 'jeton' } });
      assert.equal(r.status, 200);
      assert.ok(r.json.token);
      assert.doesNotMatch(r.text, /passwordHash|tokenVersion|\$2[aby]\$/);
    });

    it('connexion Google : un jeton refusé ne divulgue pas la raison', async () => {
      mock.method(GoogleAuthService, 'verifyToken', async () => {
        throw new Error('Wrong recipient, payload audience != requiredAudience');
      });
      const r = await call('POST', '/api/auth/google', { body: { idToken: 'jeton' } });
      assert.equal(r.status, 401);
      assert.doesNotMatch(r.text, /audience/);
    });

    it('mot de passe oublié : même réponse (compte existant, inconnu, envoi en échec)', async () => {
      await makeUser('exists');
      const known = await call('POST', '/api/auth/forgot-password', { body: { email: 'exists@api.test' } });
      const unknown = await call('POST', '/api/auth/forgot-password', { body: { email: 'nobody@api.test' } });
      mock.method(EmailService, 'sendPasswordResetEmail', async () => { throw new Error('SMTP en panne'); });
      const failing = await call('POST', '/api/auth/forgot-password', { body: { email: 'exists@api.test' } });

      assert.equal(known.status, 200);
      assert.equal(unknown.status, 200);
      assert.equal(failing.status, 200);
      assert.deepEqual(known.json, unknown.json);
      assert.deepEqual(known.json, failing.json);
      assert.doesNotMatch(failing.text, /SMTP/);
    });

    it('en-têtes de sécurité : pas de X-Powered-By, nosniff', async () => {
      const r = await call('GET', '/api/inconnue');
      assert.equal(r.headers.get('x-powered-by'), null);
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    });
  });

  describe('limitation de débit (force brute)', () => {
    it('la 6e tentative de connexion sur un même compte est refusée (429 + Retry-After)', async () => {
      await makeUser('brute');
      const attempt = () =>
        call('POST', '/api/auth/login', { body: { email: 'brute@api.test', password: 'mauvais-mot-de-passe' } });

      for (let i = 0; i < 5; i++) assert.equal((await attempt()).status, 401);
      const blocked = await attempt();
      assert.equal(blocked.status, 429);
      assert.ok(Number(blocked.headers.get('retry-after')) > 0);

      // Même le bon mot de passe est refusé pendant le blocage.
      const good = await call('POST', '/api/auth/login', { body: { email: 'brute@api.test', password: PASSWORD } });
      assert.equal(good.status, 429);
    });

    it('un autre compte n\'est pas bloqué par la limite d\'un premier', async () => {
      await makeUser('one');
      await makeUser('two');
      for (let i = 0; i < 6; i++) {
        await call('POST', '/api/auth/login', { body: { email: 'one@api.test', password: 'mauvais-mot-de-passe' } });
      }
      const r = await call('POST', '/api/auth/login', { body: { email: 'two@api.test', password: PASSWORD } });
      assert.equal(r.status, 200);
    });

    it('le compteur est partagé entre instances (deux serveurs, une base)', async () => {
      await makeUser('shared');
      const body = { email: 'shared@api.test', password: 'mauvais-mot-de-passe' };
      for (let i = 0; i < 3; i++) await call('POST', '/api/auth/login', { body });
      for (let i = 0; i < 2; i++) await call('POST', '/api/auth/login', { body, base: secondUrl });

      const r = await call('POST', '/api/auth/login', { body, base: secondUrl });
      assert.equal(r.status, 429);
    });

    it('les tentatives en rafale concurrentes sont comptées sans perte (atomicité)', async () => {
      await makeUser('burst');
      const body = { email: 'burst@api.test', password: 'mauvais-mot-de-passe' };
      const results = await Promise.all(
        Array.from({ length: 12 }, () => call('POST', '/api/auth/login', { body })),
      );
      const statuses = results.map((r) => r.status);
      assert.equal(statuses.filter((s) => s === 401).length, 5);
      assert.equal(statuses.filter((s) => s === 429).length, 7);
    });

    it('l\'e-mail n\'est pas stocké en clair dans la table des compteurs', async () => {
      await call('POST', '/api/auth/login', { body: { email: 'secret-mail@api.test', password: 'x'.repeat(10) } });
      const keys = (await prisma.rateLimit.findMany()).map((k) => k.key).join(' ');
      assert.doesNotMatch(keys, /secret-mail|api\.test/);
    });

    it('mot de passe oublié : limité par compte (3 par heure)', async () => {
      await makeUser('forgot');
      const go = () => call('POST', '/api/auth/forgot-password', { body: { email: 'forgot@api.test' } });
      for (let i = 0; i < 3; i++) assert.equal((await go()).status, 200);
      assert.equal((await go()).status, 429);
    });

    it('limite globale : la 301e requête d\'une minute est refusée', async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 301; i += 25) {
        const size = Math.min(25, 301 - i);
        const batch = await Promise.all(
          Array.from({ length: size }, () => call('GET', '/api/inconnue')),
        );
        statuses.push(...batch.map((r) => r.status));
      }
      assert.equal(statuses.filter((s) => s === 404).length, 300);
      assert.equal(statuses.filter((s) => s === 429).length, 1);
    });

    it('un compteur expiré repart de zéro', async () => {
      await makeUser('expire');
      const body = { email: 'expire@api.test', password: 'mauvais-mot-de-passe' };
      for (let i = 0; i < 6; i++) await call('POST', '/api/auth/login', { body });
      await prisma.rateLimit.updateMany({ data: { resetAt: new Date(Date.now() - 1000) } });
      const r = await call('POST', '/api/auth/login', { body });
      assert.equal(r.status, 401);
    });
  });

  describe('CORS', () => {
    it('origine autorisée : en-tête renvoyé, sans credentials', async () => {
      const r = await call('GET', '/api/inconnue', { headers: { Origin: 'http://localhost:8081' } });
      assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:8081');
      assert.equal(r.headers.get('access-control-allow-credentials'), null);
    });

    it('origine inconnue : aucun en-tête CORS', async () => {
      const r = await call('GET', '/api/inconnue', { headers: { Origin: 'https://evil.example' } });
      assert.equal(r.headers.get('access-control-allow-origin'), null);
    });

    it('requête préliminaire d\'une origine inconnue : aucune autorisation', async () => {
      const r = await call('OPTIONS', '/api/auth/login', {
        headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
      });
      assert.equal(r.headers.get('access-control-allow-origin'), null);
    });
  });

  describe('sessions', () => {
    it('déconnexion : le jeton existant est révoqué', async () => {
      const u = await makeUser('logout');
      const login = await call('POST', '/api/auth/login', { body: { email: 'logout@api.test', password: PASSWORD } });
      const token = login.json.token as string;

      assert.equal((await call('GET', '/api/users/playlists', { token })).status, 200);
      assert.equal((await call('POST', '/api/auth/logout', { token })).status, 200);
      assert.equal((await call('GET', '/api/users/playlists', { token })).status, 401);

      // Une nouvelle connexion fonctionne.
      const again = await call('POST', '/api/auth/login', { body: { email: 'logout@api.test', password: PASSWORD } });
      assert.equal((await call('GET', '/api/users/playlists', { token: again.json.token })).status, 200);
      assert.ok(u.id);
    });

    it('réinitialisation du mot de passe : les sessions ouvertes sont révoquées', async () => {
      const u = await makeUser('reset');
      const token = tokenOf(u.id);
      assert.equal((await call('GET', '/api/users/playlists', { token })).status, 200);

      await call('POST', '/api/auth/forgot-password', { body: { email: 'reset@api.test' } });
      const mail = sentMails.find((m) => m.to === 'reset@api.test')!;
      const r = await call('POST', '/api/auth/reset-password', {
        body: { token: mail.token, password: 'un-nouveau-mot-de-passe' },
      });
      assert.equal(r.status, 200);

      assert.equal((await call('GET', '/api/users/playlists', { token })).status, 401);
    });

    it('réinitialisation : mot de passe trop court refusé', async () => {
      const r = await call('POST', '/api/auth/reset-password', { body: { token: 'abc', password: 'court' } });
      assert.equal(r.status, 400);
    });
  });

  describe('accès aux données : chacun ne voit que les siennes', () => {
    let owner: { id: string };
    let other: { id: string };
    let ownerToken: string;
    let otherToken: string;
    let privateId: string;

    beforeEach(async () => {
      owner = await makeUser('owner');
      other = await makeUser('other');
      ownerToken = tokenOf(owner.id);
      otherToken = tokenOf(other.id);
      privateId = (await prisma.playlist.create({
        data: { title: 'Privée', ownerId: owner.id, isPublic: false },
      })).id;
    });

    it('lire une playlist privée d\'autrui : 403', async () => {
      assert.equal((await call('GET', `/api/playlists/${privateId}`, { token: otherToken })).status, 403);
      assert.equal((await call('GET', `/api/playlists/${privateId}`, { token: ownerToken })).status, 200);
    });

    it('modifier / supprimer la playlist d\'autrui : 403 (pas 500)', async () => {
      const put = await call('PUT', `/api/playlists/${privateId}`, {
        token: otherToken, body: { title: 'Piratée', isPublic: true },
      });
      assert.equal(put.status, 403);
      assert.equal((await call('DELETE', `/api/playlists/${privateId}`, { token: otherToken })).status, 403);
      assert.equal((await prisma.playlist.findUniqueOrThrow({ where: { id: privateId } })).title, 'Privée');
    });

    it('changer la visibilité de la playlist d\'autrui : 403', async () => {
      const r = await call('PATCH', `/api/users/playlists/${privateId}/visibility`, { token: otherToken });
      assert.equal(r.status, 403);
    });

    it('lister les membres ou en ajouter sans être propriétaire : 403', async () => {
      assert.equal((await call('GET', `/api/playlists/${privateId}/members`, { token: otherToken })).status, 403);
      const add = await call('POST', `/api/playlists/${privateId}/members`, {
        token: otherToken, body: { email: 'other@api.test', role: 'COLLABORATOR' },
      });
      assert.equal(add.status, 403);
    });

    it('playlist inconnue : 404', async () => {
      assert.equal((await call('GET', `/api/playlists/${UUID0}`, { token: ownerToken })).status, 404);
    });

    it('un étranger ne peut pas ajouter de morceau et ne crée aucune ligne en base', async () => {
      const r = await call('POST', `/api/playlists/${privateId}/items`, {
        token: otherToken,
        body: {
          title: 'T', artist: 'A', album: 'B', duration: 10, provider: 'DEEZER',
          providerId: '777', url: 'https://www.deezer.com/track/777',
        },
      });
      assert.equal(r.status, 403);
      assert.equal(await prisma.musicTrack.count(), 0);
    });

    it('retirer un vote inexistant : 404 (pas 500)', async () => {
      const track = await prisma.musicTrack.create({
        data: { title: 'T', artist: 'A', duration: 1, provider: 'DEEZER', providerId: '1', url: 'https://x.test/1' },
      });
      const item = await prisma.playlistItem.create({
        data: { playlistId: privateId, trackId: track.id, position: 1, addedById: owner.id },
      });
      const r = await call('DELETE', `/api/playlists/${privateId}/items/${item.id}/vote`, { token: ownerToken });
      assert.equal(r.status, 404);
      assert.equal(r.json.success, false);
    });

    it('la liste « mes playlists » ne contient que les siennes', async () => {
      await prisma.playlist.create({ data: { title: 'À other', ownerId: other.id } });
      const r = await call('GET', '/api/users/playlists', { token: ownerToken });
      assert.deepEqual(r.json.map((p: any) => p.title), ['Privée']);
    });
  });
});
