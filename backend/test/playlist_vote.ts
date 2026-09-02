import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/prisma';
import { PlaylistService } from '../src/services/playlistService';
import { Provider } from '../generated/prisma';

// Helper pour formater les logs
const logTest = (step: string, details?: any) => {
  console.log(
    `  ℹ️  [LOG] ${step}`,
    details ? JSON.stringify(details, null, 2) : '',
  );
};

const logError = (testName: string, error: any) => {
  console.error(`\n❌ [FAIL] ${testName}`);
  console.error(`   Message: ${error.message}`);
  if (error.actual !== undefined && error.expected !== undefined) {
    console.error(`   Attendu (expected):`, error.expected);
    console.error(`   Obtenu  (actual)  :`, error.actual);
  }
  if (error.stack) {
    console.error(`   Stack trace:\n${error.stack}\n`);
  }
};

describe('PlaylistService.voteTrack', () => {
  let user1Id: string;
  let user2Id: string;
  let playlistId: string;
  let track1Id: string;
  let track2Id: string;
  let item1Id: string;
  let item2Id: string;

  before(async () => {
    logTest(
      'Nettoyage complet de la base de données avant la suite de tests...',
    );
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();

    logTest('Création des utilisateurs de test...');
    const user1 = await prisma.user.create({
      data: {
        email: 'user1@test.com',
        passwordHash: 'hashedpassword',
        name: 'User 1',
      },
    });
    const user2 = await prisma.user.create({
      data: {
        email: 'user2@test.com',
        passwordHash: 'hashedpassword',
        name: 'User 2',
      },
    });
    user1Id = user1.id;
    user2Id = user2.id;

    logTest('Création des pistes de test...');
    const t1 = await prisma.musicTrack.create({
      data: {
        title: 'Track A',
        artist: 'Artist A',
        provider: Provider.DEEZER,
        providerId: '1001',
        duration: 200,
        url: 'https://www.deezer.com/track/1001',
      },
    });
    const t2 = await prisma.musicTrack.create({
      data: {
        title: 'Track B',
        artist: 'Artist B',
        provider: Provider.DEEZER,
        providerId: '1002',
        duration: 400,
        url: 'https://www.deezer.com/track/1002',
      },
    });
    track1Id = t1.id;
    track2Id = t2.id;
  });

  beforeEach(async () => {
    logTest('Réinitialisation des playlists et votes avant chaque test...');
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlist.deleteMany();

    const playlist = await prisma.playlist.create({
      data: {
        title: 'Test Playlist',
        ownerId: user1Id,
        isPublic: true,
      },
    });
    playlistId = playlist.id;

    const item1 = await prisma.playlistItem.create({
      data: {
        playlistId,
        trackId: track1Id,
        position: 1,
        addedById: user1Id,
        createdAt: new Date('2026-01-01T10:00:00Z'),
      },
    });

    const item2 = await prisma.playlistItem.create({
      data: {
        playlistId,
        trackId: track2Id,
        position: 2,
        addedById: user1Id,
        createdAt: new Date('2026-01-01T10:05:00Z'),
      },
    });

    item1Id = item1.id;
    item2Id = item2.id;
    logTest('État initial prêt', {
      item1Id_pos1: item1Id,
      item2Id_pos2: item2Id,
    });
  });

  after(async () => {
    logTest('Nettoyage puis Deconnexion de Prisma...');
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();
    await prisma.$disconnect();
  });

  it('devrait réordonner les pistes quand le 2ème morceau reçoit plus de votes', async () => {
    const testName = "Réordonnancement lors d'un vote sur le 2ème morceau";
    try {
      logTest(`Exécution: ${testName}`);
      logTest('User 1 vote pour Track B (item2)...');

      const result = await PlaylistService.addVoteToTrack(
        playlistId,
        item2Id,
        user1Id,
      );
      logTest('Résultat obtenu après vote:', {
        hasReordered: result.hasReordered,
        positions: result.items.map((i: any) => ({
          id: i.id,
          position: i.position,
          votes: i.votes.length,
        })),
      });

      assert.equal(result.hasReordered, true, 'hasReordered doit être true');
      assert.equal(result.items.length, 2, 'Doit contenir 2 éléments');
      assert.equal(
        result.items[0].id,
        item2Id,
        'Track B doit être en 1ère position',
      );
      assert.equal(
        result.items[0].position,
        1,
        'Position de Track B doit être 1',
      );
      assert.equal(
        result.items[0].votes.length,
        1,
        'Track B doit avoir 1 vote',
      );
      assert.equal(
        result.items[1].id,
        item1Id,
        'Track A doit passer en 2ème position',
      );
      assert.equal(
        result.items[1].position,
        2,
        'Position de Track A doit être 2',
      );

      logTest(`✅ [SUCCESS] ${testName}`);
    } catch (error) {
      logError(testName, error);
      throw error;
    }
  });

  it("devrait annuler le vote (toggle) et réordonner à nouveau si l'utilisateur re-clique", async () => {
    const testName = 'Annulation de vote (Toggle)';
    try {
      logTest(`Exécution: ${testName}`);
      logTest('1. Premier clic : vote pour item2...');
      await PlaylistService.addVoteToTrack(playlistId, item2Id, user1Id);

      logTest('2. Deuxième clic : annulation du vote sur item2...');
      const result = await PlaylistService.addVoteToTrack(
        playlistId,
        item2Id,
        user1Id,
      );

      logTest('Résultat obtenu après annulation:', {
        hasReordered: result.hasReordered,
        positions: result.items.map((i: any) => ({
          id: i.id,
          position: i.position,
          votes: i.votes.length,
        })),
      });

      assert.equal(
        result.hasReordered,
        true,
        "hasReordered doit être true lors du retour à l'état initial",
      );
      assert.equal(
        result.items[0].id,
        item1Id,
        'Track A doit repasser en 1ère position',
      );
      assert.equal(
        result.items[0].position,
        1,
        'Position de Track A doit être 1',
      );
      assert.equal(
        result.items[0].votes.length,
        0,
        'Track A doit avoir 0 vote',
      );
      assert.equal(
        result.items[1].id,
        item2Id,
        'Track B doit repasser en 2ème position',
      );
      assert.equal(
        result.items[1].position,
        2,
        'Position de Track B doit être 2',
      );

      logTest(`✅ [SUCCESS] ${testName}`);
    } catch (error) {
      logError(testName, error);
      throw error;
    }
  });

  it("ne doit pas émettre de changement d'ordre (hasReordered: false) si le vote ne modifie pas le classement", async () => {
    const testName = "Vote sans changement d'ordre";
    try {
      logTest(`Exécution: ${testName}`);
      logTest('User 1 vote pour Track A (déjà en 1ère position)...');

      const result = await PlaylistService.addVoteToTrack(
        playlistId,
        item1Id,
        user1Id,
      );
      logTest('Résultat obtenu:', {
        hasReordered: result.hasReordered,
        positions: result.items.map((i: any) => ({
          id: i.id,
          position: i.position,
          votes: i.votes.length,
        })),
      });

      assert.equal(
        result.hasReordered,
        false,
        "hasReordered doit être false car le classement n'a pas changé",
      );
      assert.equal(result.items[0].id, item1Id, 'Track A reste 1er');
      assert.equal(result.items[0].position, 1, 'Position de Track A reste 1');
      assert.equal(
        result.items[0].votes.length,
        1,
        'Track A a maintenant 1 vote',
      );

      logTest(`✅ [SUCCESS] ${testName}`);
    } catch (error) {
      logError(testName, error);
      throw error;
    }
  });
});
