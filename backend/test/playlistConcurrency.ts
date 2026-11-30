import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/prisma';
import { PlaylistService } from '../src/services/playlistService';

const logTest = (step: string, details?: any) => {
  console.log(
    `  ℹ️  [LOG] ${step}`,
    details ? JSON.stringify(details, null, 2) : '',
  );
};

const logError = (testName: string, error: any) => {
  console.error(`\n❌ [FAIL] ${testName}`);
  console.error(`   Message: ${error.message}`);
  if (error.stack) {
    console.error(`   Stack trace:\n${error.stack}\n`);
  }
};

describe('PlaylistService - Tests de Concurrence', () => {
  let userIds: string[] = [];
  let playlistId: string;
  let item1Id: string;
  let item2Id: string;

  before(async () => {
    logTest('Nettoyage global de la DB...');
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();

    logTest('Création de 10 utilisateurs distincts...');
    for (let i = 1; i <= 10; i++) {
      const user = await prisma.user.create({
        data: {
          email: `concurrent_user_${i}@test.com`,
          passwordHash: 'not-a-real-hash',
          name: `User ${i}`,
        },
      });
      userIds.push(user.id);
    }

    logTest('Création des morceaux...');
    const track1 = await prisma.musicTrack.create({
      data: {
        title: 'Concurrent Track A',
        artist: 'Artist A',
        providerId: '9001',
        provider: 'DEEZER',
        url: 'https://www.deezer.com/track/9001',
        album: 'Album A',
        duration: 300,
      },
    });
    const track2 = await prisma.musicTrack.create({
      data: {
        title: 'Concurrent Track B',
        artist: 'Artist B',
        providerId: '9002',
        provider: 'DEEZER',
        url: 'https://www.deezer.com/track/9002',
        album: 'Album B',
        duration: 300,
      },
    });

    const playlist = await prisma.playlist.create({
      data: {
        title: 'Concurrency Playlist',
        ownerId: userIds[0],
      },
    });
    playlistId = playlist.id;

    const item1 = await prisma.playlistItem.create({
      data: {
        playlistId,
        trackId: track1.id,
        position: 1,
        addedById: userIds[0],
        createdAt: new Date('2026-01-01T10:00:00Z'),
      },
    });

    const item2 = await prisma.playlistItem.create({
      data: {
        playlistId,
        trackId: track2.id,
        position: 2,
        addedById: userIds[0],
        createdAt: new Date('2026-01-01T10:05:00Z'),
      },
    });

    item1Id = item1.id;
    item2Id = item2.id;
  });

  beforeEach(async () => {
    await prisma.musicTrackVote.deleteMany();
    // Remet la position initiale
    await prisma.playlistItem.update({
      where: { id: item1Id },
      data: { position: 1 },
    });
    await prisma.playlistItem.update({
      where: { id: item2Id },
      data: { position: 2 },
    });
  });

  after(async () => {
    await prisma.$disconnect();
  });

  it('devrait gérer 10 votes simultanés de 10 utilisateurs différents sans erreur ni perte de vote', async () => {
    const testName = '10 votes simultanés (utilisateurs différents)';
    try {
      logTest(`Exécution: ${testName}`);
      logTest(
        'Lancement de 10 requêtes de vote en parallèle via Promise.all...',
      );

      // Simulation de 10 requêtes simultanées pour le même item (item2)
      const votePromises = userIds.map((userId) =>
        PlaylistService.addVoteToTrack(playlistId, item2Id, userId),
      );

      // Exécution parallèle stricte
      const results = await Promise.all(votePromises);

      logTest('Toutes les requêtes se sont exécutées sans crash.');

      // Vérification en DB du nombre réel de votes enregistrés
      const totalVotes = await prisma.musicTrackVote.count({
        where: { itemId: item2Id },
      });

      logTest(`Nombre total de votes comptabilisés en DB: ${totalVotes}`);
      assert.equal(totalVotes, 10, 'La DB doit contenir exactement 10 votes');

      // Vérification de la nouvelle position (Track B doit être passé en 1ère position)
      const updatedItem2 = await prisma.playlistItem.findUnique({
        where: { id: item2Id },
      });
      assert.equal(
        updatedItem2?.position,
        1,
        'Track B doit être remonté en position 1',
      );

      logTest(`✅ [SUCCESS] ${testName}`);
    } catch (error) {
      logError(testName, error);
      throw error;
    }
  });

  it("devrait empêcher le double-vote simultané (race condition) d'un MÊME utilisateur via Promise.all", async () => {
    const testName = 'Votes simultanés en doublon par un même utilisateur';
    try {
      logTest(`Exécution: ${testName}`);
      const singleUser = userIds[0];

      logTest(
        'Envoi simultané de 5 demandes de vote par le MÊME utilisateur...',
      );

      // Exécution de 5 requêtes simultanées avec la même identité
      const duplicatePromises = Array(5)
        .fill(null)
        .map(() =>
          PlaylistService.addVoteToTrack(playlistId, item1Id, singleUser),
        );

      // Promise.allSettled permet de capturer les résultats (succès ou échecs)
      const results = await Promise.allSettled(duplicatePromises);

      const fulfilled = results.filter((r) => r.status === 'fulfilled');
      const rejected = results.filter((r) => r.status === 'rejected');

      logTest(
        `Requêtes réussies: ${fulfilled.length}, Requêtes gérées/rejetées: ${rejected.length}`,
      );

      // Grâce à la contrainte unique Prisma @@unique([itemId, userId]), il ne peut y avoir qu'un seul vote
      const totalVotesInDb = await prisma.musicTrackVote.count({
        where: { itemId: item1Id, userId: singleUser },
      });

      logTest(`Nombre de votes en DB pour cet utilisateur: ${totalVotesInDb}`);
      assert.ok(
        totalVotesInDb <= 1,
        'Il ne doit jamais y avoir plus de 1 vote en DB pour un même utilisateur',
      );

      logTest(`✅ [SUCCESS] ${testName}`);
    } catch (error) {
      logError(testName, error);
      throw error;
    }
  });
});
