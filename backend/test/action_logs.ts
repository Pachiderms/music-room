import { describe, it, before, after, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { io as connect, Socket } from 'socket.io-client';

import prisma from '../src/prisma';
import { createApp } from '../src/app';
import { initSocket, getIO } from '../src/socket';
import { setLogSink, resetLogSink } from '../src/logger';
import { EmailService } from '../src/services/emailService';

const CLIENT = {
  'X-Client-Platform': 'android',
  'X-Client-Device': 'Pixel 8',
  'X-Client-App-Version': '1.2.3',
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Journal des actions (plateforme, appareil, version)', () => {
  let server: Server;
  let url: string;
  let lines: string[];
  const logs = () => lines.map((l) => JSON.parse(l));
  const http = () => logs().filter((l) => l.type === 'http');
  const sockets: Socket[] = [];

  let userId: string;
  let token: string;
  const PASSWORD = 'mot-de-passe-de-test';

  async function call(method: string, path: string, opts: {
    body?: unknown; token?: string; headers?: Record<string, string>;
  } = {}) {
    const res = await fetch(url + path, {
      method,
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
        ...(opts.headers ?? CLIENT),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
    await res.text();
    // Le journal est écrit à la fin de la réponse : on laisse l'événement 'finish' passer.
    await wait(20);
    return res;
  }

  before(async () => {
    server = createServer(createApp());
    initSocket(server);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    sockets.forEach((s) => s.close());
    await getIO().close();
    resetLogSink();
    mock.restoreAll();
    await prisma.rateLimit.deleteMany();
  });

  beforeEach(async () => {
    mock.restoreAll();
    mock.method(EmailService, 'sendVerificationEmail', async () => {});
    mock.method(EmailService, 'sendPasswordResetEmail', async () => {});

    await prisma.rateLimit.deleteMany();
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.passwordResetToken.deleteMany();
    await prisma.emailVerificationToken.deleteMany();
    await prisma.user.deleteMany();

    userId = (await prisma.user.create({
      data: {
        email: 'logs@api.test', name: 'Logs', emailVerified: true,
        passwordHash: await bcrypt.hash(PASSWORD, 4),
      },
    })).id;
    token = jwt.sign({ userId, v: 0 }, process.env.JWT_SECRET!, { expiresIn: '1h' });

    lines = [];
    setLogSink((l) => lines.push(l));
  });

  describe('requêtes HTTP', () => {
    it('une requête authentifiée est journalisée avec client, utilisateur et résultat', async () => {
      const res = await call('GET', '/api/users/playlists', { token });
      const [log] = http();

      assert.equal(http().length, 1);
      assert.equal(log.method, 'GET');
      assert.equal(log.route, '/api/users/playlists');
      assert.equal(log.status, 200);
      assert.equal(log.level, 'info');
      assert.equal(log.userId, userId);
      assert.deepEqual(log.client, { platform: 'android', device: 'Pixel 8', appVersion: '1.2.3' });
      assert.equal(typeof log.durationMs, 'number');
      assert.ok(!Number.isNaN(Date.parse(log.time)));
      assert.equal(log.requestId, res.headers.get('x-request-id'));
    });

    it('une requête refusée (401) est journalisée en "warn", sans utilisateur', async () => {
      await call('GET', '/api/users/playlists');
      const [log] = http();
      assert.equal(log.status, 401);
      assert.equal(log.level, 'warn');
      assert.equal(log.userId, null);
    });

    it('404, 400 et 429 sont journalisés aussi', async () => {
      await call('GET', '/api/inconnue');
      await call('POST', '/api/auth/login', { body: { email: 'pas-un-email' } });
      for (let i = 0; i < 6; i++) {
        await call('POST', '/api/auth/login', { body: { email: 'logs@api.test', password: 'mauvais-mot-de-passe' } });
      }
      const statuses = http().map((l) => l.status);
      assert.ok(statuses.includes(404));
      assert.ok(statuses.includes(400));
      assert.ok(statuses.includes(429));
      assert.equal(http().length, 8);
    });

    it('en-têtes client absents : "unknown" ; invalides : "invalid" (jamais la valeur brute)', async () => {
      await call('GET', '/api/inconnue', { headers: {} });
      await call('GET', '/api/inconnue', {
        headers: {
          'X-Client-Platform': '<script>alert(1)</script>',
          'X-Client-Device': 'x'.repeat(200),
          'X-Client-App-Version': '1.0',
        },
      });
      const [absent, invalid] = http();
      assert.deepEqual(absent.client, { platform: 'unknown', device: 'unknown', appVersion: 'unknown' });
      assert.equal(invalid.client.platform, 'invalid');
      assert.equal(invalid.client.device, 'invalid');
      assert.equal(invalid.client.appVersion, '1.0');
      assert.doesNotMatch(lines.join('\n'), /script|xxxxx/);
    });

    it('les identifiants sont remplacés et la query string n\'est jamais journalisée', async () => {
      await call('GET', '/api/auth/verify-email?token=SECRET-TOKEN-ABC');
      await call('GET', '/api/playlists/00000000-0000-4000-8000-000000000000/members', { token });
      const [verify, members] = http();
      assert.equal(verify.route, '/api/auth/verify-email');
      assert.equal(members.route, '/api/playlists/:id/members');
      assert.doesNotMatch(lines.join('\n'), /SECRET-TOKEN-ABC|00000000-0000-4000/);
    });

    it('aucun secret dans le journal : mot de passe, jeton, e-mail, corps', async () => {
      await call('POST', '/api/auth/login', {
        body: { email: 'logs@api.test', password: PASSWORD },
      });
      await call('POST', '/api/auth/register', {
        body: { email: 'nouveau@api.test', password: 'un-autre-mot-de-passe', name: 'Nouveau' },
      });
      await call('GET', '/api/users/playlists', { token });

      const all = lines.join('\n');
      assert.doesNotMatch(all, new RegExp(PASSWORD));
      assert.doesNotMatch(all, /un-autre-mot-de-passe/);
      assert.ok(!all.includes(token), 'le jeton ne doit pas figurer dans le journal');
      assert.doesNotMatch(all, /Bearer|authorization/i);
      assert.doesNotMatch(all, /logs@api\.test|nouveau@api\.test/);
    });

    it('un User-Agent avec retour à la ligne ne peut pas forger une ligne de journal', async () => {
      await call('GET', '/api/inconnue', {
        headers: { ...CLIENT, 'User-Agent': 'curl {"type":"http","userId":"admin"}' },
      });
      assert.equal(lines.length, 1);
      assert.equal(http()[0].userId, null);
    });

    it('chaque action du mobile produit exactement une ligne avec la plateforme', async () => {
      const pid = '00000000-0000-4000-8000-000000000001';
      const actions: [string, string, unknown?][] = [
        ['POST', '/api/auth/register', { email: 'a@api.test', password: 'un-mot-de-passe', name: 'A' }],
        ['POST', '/api/auth/login', { email: 'logs@api.test', password: PASSWORD }],
        ['POST', '/api/auth/forgot-password', { email: 'logs@api.test' }],
        ['POST', '/api/auth/reset-password', { token: 'x', password: 'un-mot-de-passe' }],
        ['POST', '/api/auth/verify-email', { token: 'x' }],
        ['GET', '/api/auth/verify-email?token=x'],
        ['POST', '/api/auth/google', { idToken: 'x' }],
        ['GET', '/api/tracks/search?q=abc'],
        ['GET', '/api/users/playlists'],
        ['POST', '/api/users/playlists', { title: 'T', isPublic: true }],
        ['PATCH', `/api/users/playlists/${pid}/visibility`],
        ['POST', '/api/playlists', { title: 'T2', isPublic: true }],
        ['GET', `/api/playlists/${pid}`],
        ['PUT', `/api/playlists/${pid}`, { title: 'T', isPublic: true }],
        ['DELETE', `/api/playlists/${pid}`],
        ['POST', `/api/playlists/${pid}/members`, { email: 'a@api.test', role: 'VOTER' }],
        ['GET', `/api/playlists/${pid}/members`],
        ['DELETE', `/api/playlists/${pid}/members/${pid}`],
        ['POST', `/api/playlists/${pid}/items`, { title: 'x' }],
        ['DELETE', `/api/playlists/${pid}/tracks/${pid}`],
        ['POST', `/api/playlists/${pid}/items/${pid}/vote`],
        ['DELETE', `/api/playlists/${pid}/items/${pid}/vote`],
        ['POST', '/api/auth/logout'],
      ];
      // Évite que la limite de débit de connexion fausse le décompte.
      for (const [m, p, b] of actions) {
        await call(m, p, { body: b, token });
      }

      assert.equal(http().length, actions.length);
      for (const l of http()) {
        assert.equal(l.client.platform, 'android', `${l.method} ${l.route}`);
        assert.equal(l.client.appVersion, '1.2.3');
      }
    });
  });

  describe('Socket.IO', () => {
    const open = (auth: object) => {
      const s = connect(url, { auth, transports: ['websocket'], reconnection: false });
      sockets.push(s);
      return s;
    };
    const connected = (s: Socket) =>
      new Promise<void>((resolve, reject) => {
        s.on('connect', resolve);
        s.on('connect_error', reject);
      });
    const clientAuth = { platform: 'ios', device: 'iPhone15,2', appVersion: '2.0.0' };

    it('connexion, accès à une playlist et déconnexion journalisés avec le client', async () => {
      const p = await prisma.playlist.create({ data: { title: 'S', ownerId: userId, isPublic: false } });
      const s = open({ token, client: clientAuth });
      await connected(s);
      s.emit('join_playlist', p.id);
      await wait(250);
      s.close();
      await wait(250);

      const events = logs().filter((l) => l.type === 'socket');
      const names = events.map((e) => e.event);
      assert.deepEqual(names, ['connect', 'join_playlist', 'disconnect']);
      for (const e of events) {
        assert.equal(e.userId, userId);
        assert.deepEqual(e.client, { platform: 'ios', device: 'iPhone15,2', appVersion: '2.0.0' });
      }
      assert.equal(events[1].granted, true);
      assert.equal(events[1].playlistId, p.id);
    });

    it('un accès refusé est journalisé en "warn"', async () => {
      const other = await prisma.user.create({ data: { email: 'o@api.test', name: 'O' } });
      const p = await prisma.playlist.create({ data: { title: 'P', ownerId: other.id, isPublic: false } });
      const s = open({ token, client: clientAuth });
      await connected(s);
      s.emit('join_playlist', p.id);
      await wait(250);

      const join = logs().find((l) => l.event === 'join_playlist');
      assert.equal(join.granted, false);
      assert.equal(join.reason, 'forbidden');
      assert.equal(join.level, 'warn');
    });

    it('une authentification refusée est journalisée sans le jeton', async () => {
      const bad = open({ token: 'jeton-invalide-secret', client: clientAuth });
      await assert.rejects(connected(bad));
      const none = open({ client: clientAuth });
      await assert.rejects(connected(none));
      await wait(100);

      const fails = logs().filter((l) => l.event === 'auth_failed');
      assert.deepEqual(fails.map((f) => f.reason), ['invalid_token', 'missing_token']);
      assert.equal(fails[0].client.platform, 'ios');
      assert.doesNotMatch(lines.join('\n'), /jeton-invalide-secret/);
    });

    it('client socket absent ou forgé : "unknown" / "invalid"', async () => {
      const s = open({ token, client: { platform: 'ios\n{"type":"x"}', device: 5 } });
      await connected(s);
      await wait(100);
      const c = logs().find((l) => l.event === 'connect');
      assert.deepEqual(c.client, { platform: 'invalid', device: 'invalid', appVersion: 'unknown' });
    });
  });
});
