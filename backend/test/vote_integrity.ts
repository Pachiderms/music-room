import { describe, it, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { Provider } from '@prisma/client';

import prisma from '../src/prisma';
import { PlaylistService } from '../src/services/playlistService';

describe('Intégrité des votes', () => {
  let userId: string;
  let otherId: string;
  let playlistId: string;
  let item1Id: string;
  let item2Id: string;

  before(async () => {
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();

    userId = (await prisma.user.create({ data: { email: 'v1@vote.test', name: 'V1' } })).id;
    otherId = (await prisma.user.create({ data: { email: 'v2@vote.test', name: 'V2' } })).id;
  });

  beforeEach(async () => {
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();

    const mkTrack = (n: number) =>
      prisma.musicTrack.create({
        data: {
          title: `T${n}`, artist: 'A', provider: Provider.DEEZER,
          providerId: `${9000 + n}`, duration: 100, url: `https://x/${n}`,
        },
      });
    const [t1, t2] = [await mkTrack(1), await mkTrack(2)];

    playlistId = (await prisma.playlist.create({
      data: { title: 'Votes', ownerId: userId, isPublic: true },
    })).id;
    item1Id = (await prisma.playlistItem.create({
      data: { playlistId, trackId: t1.id, position: 1, addedById: userId,
        createdAt: new Date('2026-01-01T10:00:00Z') },
    })).id;
    item2Id = (await prisma.playlistItem.create({
      data: { playlistId, trackId: t2.id, position: 2, addedById: userId,
        createdAt: new Date('2026-01-01T10:05:00Z') },
    })).id;
  });

  after(async () => {
    await prisma.musicTrackVote.deleteMany();
  });

  const votesOf = (itemId: string) =>
    prisma.musicTrackVote.count({ where: { itemId } });

  it('changer de vote retire l\'ancien vote : un seul vote par utilisateur et playlist', async () => {
    await PlaylistService.addVoteToTrack(playlistId, item1Id, userId);
    await PlaylistService.addVoteToTrack(playlistId, item2Id, userId);

    assert.equal(await votesOf(item1Id), 0, 'l\'ancien vote doit avoir disparu');
    assert.equal(await votesOf(item2Id), 1);
    assert.equal(await prisma.musicTrackVote.count({ where: { playlistId, userId } }), 1);
  });

  it('changer de vote réordonne la playlist', async () => {
    await PlaylistService.addVoteToTrack(playlistId, item1Id, userId);
    await PlaylistService.addVoteToTrack(playlistId, item2Id, userId);

    const items = await prisma.playlistItem.findMany({
      where: { playlistId }, orderBy: { position: 'asc' },
    });
    assert.deepEqual(items.map((i) => i.id), [item2Id, item1Id]);
  });

  it('voter deux fois pour le même morceau retire le vote', async () => {
    await PlaylistService.addVoteToTrack(playlistId, item1Id, userId);
    const r = await PlaylistService.addVoteToTrack(playlistId, item1Id, userId);
    assert.equal(r.hasRemoved, true);
    assert.equal(await votesOf(item1Id), 0);
  });

  it('les votes de deux utilisateurs sont indépendants', async () => {
    await PlaylistService.addVoteToTrack(playlistId, item1Id, userId);
    await PlaylistService.addVoteToTrack(playlistId, item1Id, otherId);
    await PlaylistService.addVoteToTrack(playlistId, item2Id, userId);

    assert.equal(await votesOf(item1Id), 1);
    assert.equal(await votesOf(item2Id), 1);
  });

  it('la base refuse deux votes du même utilisateur sur la même playlist', async () => {
    await prisma.musicTrackVote.create({ data: { playlistId, itemId: item1Id, userId } });
    await assert.rejects(
      prisma.musicTrackVote.create({ data: { playlistId, itemId: item2Id, userId } }),
      (e: any) => e.code === 'P2002',
    );
  });

  it('la base refuse deux fois le même vote (même morceau, même utilisateur)', async () => {
    await prisma.musicTrackVote.create({ data: { playlistId, itemId: item1Id, userId } });
    await assert.rejects(
      prisma.musicTrackVote.create({ data: { playlistId, itemId: item1Id, userId } }),
      (e: any) => e.code === 'P2002',
    );
  });

  it('les deux contraintes d\'unicité existent bien en base', async () => {
    const rows = await prisma.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes WHERE tablename = 'MusicTrackVote'`;
    const defs = rows.map((r) => r.indexdef);
    assert.ok(
      defs.some((d) => /UNIQUE/.test(d) && /\("itemId", "userId"\)/.test(d)),
      'index unique (itemId, userId) manquant',
    );
    assert.ok(
      defs.some((d) => /UNIQUE/.test(d) && /\("playlistId", "userId"\)/.test(d)),
      'index unique (playlistId, userId) manquant',
    );
  });
});
