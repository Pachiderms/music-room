import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';
import { Provider } from '@prisma/client';

import prisma from '../src/prisma';
import { createApp } from '../src/app';
import { TrackService } from '../src/services/trackService';
import { PlaylistService } from '../src/services/playlistService';

// Issue #10 : un même morceau ne doit pas apparaître deux fois dans une playlist.
describe('Doublons de morceaux (issue #10)', () => {
  let server: Server;
  let url: string;
  let userId: string;
  let token: string;
  let playlistId: string;

  const track = (id: string, extra: object = {}) => ({
    title: `Titre ${id}`, artist: 'Artiste', album: 'Album', duration: 180,
    provider: 'DEEZER', providerId: id, url: `https://www.deezer.com/track/${id}`, ...extra,
  });

  const add = (body: unknown, playlist = playlistId) =>
    fetch(`${url}/api/playlists/${playlist}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });

  before(async () => {
    server = createServer(createApp());
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    server.close();
    await prisma.rateLimit.deleteMany();
  });

  beforeEach(async () => {
    await prisma.rateLimit.deleteMany();
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();

    userId = (await prisma.user.create({ data: { email: 'dup@test.com', name: 'Dup' } })).id;
    token = jwt.sign({ userId, v: 0 }, process.env.JWT_SECRET!, { expiresIn: '1h' });
    playlistId = (await prisma.playlist.create({
      data: { title: 'Dup', ownerId: userId, isPublic: true },
    })).id;
  });

  it('ajouter deux fois le même morceau : 201 puis 409, une seule entrée', async () => {
    const first = await add(track('100'));
    const second = await add(track('100'));

    assert.equal(first.status, 201);
    assert.equal(second.status, 409);
    assert.match((await second.json()).error, /déjà dans la playlist/);
    assert.equal(await prisma.playlistItem.count({ where: { playlistId } }), 1);
  });

  it('dix ajouts simultanés du même morceau : une seule entrée, un seul morceau en base', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => add(track('200'))));
    const statuses = results.map((r) => r.status);

    assert.equal(statuses.filter((s) => s === 201).length, 1);
    assert.equal(statuses.filter((s) => s === 409).length, 9);
    assert.equal(await prisma.playlistItem.count({ where: { playlistId } }), 1);
    assert.equal(await prisma.musicTrack.count(), 1);
  });

  it('le même morceau peut figurer dans deux playlists différentes', async () => {
    const other = await prisma.playlist.create({ data: { title: 'Autre', ownerId: userId, isPublic: true } });
    assert.equal((await add(track('300'))).status, 201);
    assert.equal((await add(track('300'), other.id)).status, 201);
    assert.equal(await prisma.musicTrack.count(), 1);
  });

  it('deux morceaux différents sont acceptés dans la même playlist', async () => {
    assert.equal((await add(track('400'))).status, 201);
    assert.equal((await add(track('401'))).status, 201);
    assert.equal(await prisma.playlistItem.count({ where: { playlistId } }), 2);
  });

  it('après suppression, le morceau peut être ajouté de nouveau', async () => {
    const created = await (await add(track('500'))).json();
    await fetch(`${url}/api/playlists/${playlistId}/tracks/${created.trackId}`, {
      method: 'DELETE', headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal((await add(track('500'))).status, 201);
  });

  it('un échec d\'ajout ne crée pas de ligne parasite et ne casse pas les votes', async () => {
    await add(track('600'));
    await add(track('600'));
    const items = await prisma.playlistItem.findMany({ where: { playlistId } });
    assert.equal(items.length, 1);
    const r = await PlaylistService.addVoteToTrack(playlistId, items[0].id, userId);
    assert.equal(r.items.length, 1);
  });

  describe('contrôle côté serveur du couple identifiant / URL Deezer', () => {
    it('refuse un identifiant différent de celui de l\'URL (même morceau sous deux identifiants)', async () => {
      assert.equal((await add(track('700'))).status, 201);
      const forged = await add(track('701', { url: 'https://www.deezer.com/track/700' }));
      assert.equal(forged.status, 400);
      assert.equal(await prisma.musicTrack.count(), 1);
    });

    it('refuse une URL Deezer sur un autre domaine ou en http', async () => {
      for (const bad of [
        'https://evil.example/track/800',
        'http://www.deezer.com/track/800',
        'https://www.deezer.com.evil.example/track/800',
        'https://www.deezer.com/album/800',
      ]) {
        assert.equal((await add(track('800', { url: bad }))).status, 400, bad);
      }
      assert.equal(await prisma.musicTrack.count(), 0);
    });

    it('accepte l\'URL avec préfixe de langue ou paramètres de suivi', async () => {
      assert.equal((await add(track('900', { url: 'https://www.deezer.com/fr/track/900' }))).status, 201);
      assert.equal((await add(track('901', { url: 'https://www.deezer.com/track/901?utm_source=deezer' }))).status, 201);
    });
  });

  describe('TrackService.findOrCreateTrack', () => {
    const dto = (id: string) => ({
      title: 'T', artist: 'A', album: 'B', duration: 1, provider: Provider.DEEZER,
      providerId: id, url: `https://www.deezer.com/track/${id}`,
    });

    it('vingt appels simultanés : un seul morceau, aucune erreur', async () => {
      const results = await Promise.all(
        Array.from({ length: 20 }, () => TrackService.findOrCreateTrack(dto('1000'))),
      );
      assert.equal(new Set(results.map((t) => t.id)).size, 1);
      assert.equal(await prisma.musicTrack.count(), 1);
    });

    it('un second appel renvoie le morceau existant sans le modifier', async () => {
      const first = await TrackService.findOrCreateTrack(dto('1100'));
      const again = await TrackService.findOrCreateTrack({ ...dto('1100'), title: 'Titre piraté' });
      assert.equal(again.id, first.id);
      assert.equal(again.title, 'T');
    });
  });

  it('la base refuse directement un doublon (contrainte unique)', async () => {
    const t = await prisma.musicTrack.create({
      data: { title: 'T', artist: 'A', duration: 1, provider: 'DEEZER', providerId: '1200', url: 'https://www.deezer.com/track/1200' },
    });
    await prisma.playlistItem.create({ data: { playlistId, trackId: t.id, position: 1, addedById: userId } });
    await assert.rejects(
      prisma.playlistItem.create({ data: { playlistId, trackId: t.id, position: 2, addedById: userId } }),
      (e: any) => e.code === 'P2002',
    );
  });
});
