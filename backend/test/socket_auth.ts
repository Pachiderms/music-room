import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { io as connect, Socket } from 'socket.io-client';
import { PlaylistMemberRole } from '@prisma/client';

import prisma from '../src/prisma';
import { initSocket, getIO } from '../src/socket';
import { createApp } from '../src/app';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('Socket.IO : authentification et rooms', () => {
  let httpServer: HttpServer;
  let url: string;
  const sockets: Socket[] = [];

  let ownerId: string;
  let memberId: string;
  let outsiderId: string;
  let privateId: string;
  let publicId: string;

  const tokenFor = (userId: string) =>
    jwt.sign({ userId }, process.env.JWT_SECRET!, { expiresIn: '1h' });

  const open = (token?: string) => {
    const s = connect(url, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
    });
    sockets.push(s);
    return s;
  };

  const connected = (s: Socket) =>
    new Promise<void>((resolve, reject) => {
      s.on('connect', resolve);
      s.on('connect_error', (e) => reject(e));
    });

  // Rejoint une room et dit si le serveur a répondu par une erreur d'accès.
  async function join(s: Socket, playlistId: string) {
    let error: string | undefined;
    s.once('playlist_error', (p: { error: string }) => (error = p.error));
    s.emit('join_playlist', playlistId);
    await wait(300);
    return error;
  }

  // Diffuse dans la room et dit si ce client a reçu l'événement.
  async function receivesBroadcast(s: Socket, playlistId: string) {
    let got = false;
    s.once('probe', () => (got = true));
    getIO().to(`playlist:${playlistId}`).emit('probe', {});
    await wait(300);
    return got;
  }

  before(async () => {
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.user.deleteMany();

    const mk = (n: string) =>
      prisma.user.create({ data: { email: `${n}@socket.test`, name: n } });
    ownerId = (await mk('owner')).id;
    memberId = (await mk('member')).id;
    outsiderId = (await mk('outsider')).id;

    privateId = (await prisma.playlist.create({
      data: { title: 'Privée', ownerId, isPublic: false },
    })).id;
    publicId = (await prisma.playlist.create({
      data: { title: 'Publique', ownerId, isPublic: true },
    })).id;
    await prisma.playlistMember.create({
      data: { playlistId: privateId, userId: memberId, role: PlaylistMemberRole.VOTER },
    });

    httpServer = createServer(createApp());
    initSocket(httpServer);
    await new Promise<void>((r) => httpServer.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  });

  after(async () => {
    sockets.forEach((s) => s.close());
    await getIO().close();
    await prisma.playlistMember.deleteMany();
  });

  it('refuse une connexion sans token', async () => {
    await assert.rejects(connected(open()), /Authentication required/);
  });

  it('refuse un token signé avec un autre secret', async () => {
    const forged = jwt.sign({ userId: ownerId }, 'mauvais-secret');
    await assert.rejects(connected(open(forged)), /Invalid token/);
  });

  it('refuse un token expiré', async () => {
    const expired = jwt.sign({ userId: ownerId }, process.env.JWT_SECRET!, { expiresIn: -10 });
    await assert.rejects(connected(open(expired)), /Invalid token/);
  });

  it('refuse un token sans userId', async () => {
    const noUser = jwt.sign({ foo: 'bar' }, process.env.JWT_SECRET!);
    await assert.rejects(connected(open(noUser)), /Invalid token/);
  });

  it('accepte un token valide', async () => {
    await connected(open(tokenFor(ownerId)));
  });

  it('un étranger ne rejoint pas la room d\'une playlist privée', async () => {
    const s = open(tokenFor(outsiderId));
    await connected(s);
    assert.equal(await join(s, privateId), 'Accès interdit.');
    assert.equal(await receivesBroadcast(s, privateId), false);
  });

  it('un membre rejoint la room d\'une playlist privée et reçoit les diffusions', async () => {
    const s = open(tokenFor(memberId));
    await connected(s);
    assert.equal(await join(s, privateId), undefined);
    assert.equal(await receivesBroadcast(s, privateId), true);
  });

  it('un étranger rejoint la room d\'une playlist publique', async () => {
    const s = open(tokenFor(outsiderId));
    await connected(s);
    assert.equal(await join(s, publicId), undefined);
    assert.equal(await receivesBroadcast(s, publicId), true);
  });

  it('une playlist inexistante renvoie une erreur et ne crée pas de room', async () => {
    const s = open(tokenFor(ownerId));
    await connected(s);
    const err = await join(s, '00000000-0000-0000-0000-000000000000');
    assert.equal(err, 'Impossible de rejoindre cette playlist.');
  });

  it('un jeton révoqué ne permet plus de se connecter', async () => {
    const token = tokenFor(outsiderId);
    await prisma.user.update({ where: { id: outsiderId }, data: { tokenVersion: { increment: 1 } } });
    try {
      await assert.rejects(connected(open(token)), /Invalid token/);
    } finally {
      await prisma.user.update({ where: { id: outsiderId }, data: { tokenVersion: 0 } });
    }
  });

  it('un identifiant de playlist invalide est refusé sans planter', async () => {
    const s = open(tokenFor(ownerId));
    await connected(s);
    assert.equal(await join(s, 'pas-un-uuid'), 'Identifiant invalide.');
    s.emit('join_playlist', { evil: true });
    await wait(200);
    assert.equal(s.connected, true);
  });

  it('un membre retiré par le propriétaire cesse de recevoir les événements', async () => {
    const p = await prisma.playlist.create({ data: { title: 'Kick', ownerId, isPublic: false } });
    await prisma.playlistMember.create({
      data: { playlistId: p.id, userId: memberId, role: PlaylistMemberRole.VOTER },
    });
    const s = open(tokenFor(memberId));
    await connected(s);
    await join(s, p.id);
    assert.equal(await receivesBroadcast(s, p.id), true);

    const res = await fetch(`${url}/api/playlists/${p.id}/members/${memberId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenFor(ownerId)}` },
    });
    assert.equal(res.status, 200);

    assert.equal(await receivesBroadcast(s, p.id), false);
  });

  it('une playlist rendue privée expulse les non-membres de la room', async () => {
    const p = await prisma.playlist.create({ data: { title: 'Bascule', ownerId, isPublic: true } });
    const s = open(tokenFor(outsiderId));
    await connected(s);
    await join(s, p.id);
    assert.equal(await receivesBroadcast(s, p.id), true);

    const res = await fetch(`${url}/api/playlists/${p.id}`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${tokenFor(ownerId)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Bascule', isPublic: false }),
    });
    assert.equal(res.status, 200);

    assert.equal(await receivesBroadcast(s, p.id), false);
  });

  it('quitter une room arrête les diffusions', async () => {
    const s = open(tokenFor(memberId));
    await connected(s);
    await join(s, privateId);
    s.emit('leave_playlist', privateId);
    await wait(200);
    assert.equal(await receivesBroadcast(s, privateId), false);
  });
});
