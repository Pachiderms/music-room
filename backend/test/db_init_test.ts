import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, PlaylistMemberRole, Provider } from '@prisma/client';

const connectionString = process.env.DATABASE_URL;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function cleanDatabase() {
  await prisma.musicTrackVote.deleteMany();
  await prisma.playlistItem.deleteMany();
  await prisma.playlistMember.deleteMany();
  await prisma.playlist.deleteMany();
  await prisma.musicTrack.deleteMany();
  await prisma.user.deleteMany();
}

before(async () => {
  await cleanDatabase();
});

beforeEach(async () => {
  await cleanDatabase();
});

after(async () => {
  await cleanDatabase();
  await prisma.$disconnect();
  await pool.end();
});

// --- TESTS DES MODÈLES DE BASE ---

test('Model User : Création et comptage', async () => {
  try {
    for (let i = 0; i < 15; i++) {
      await prisma.user.create({
        data: { email: `test${i}@example.com`, name: `TestUser_${i}` },
      });
    }
    const userCount = await prisma.user.count();
    assert.equal(userCount, 15);
  } catch (error) {
    console.error(
      '[LOG ECHEC] Erreur lors de la création/comptage des utilisateurs :',
      error,
    );
    throw error;
  }
});

test("Model MusicTrack : Création d'un morceau", async () => {
  try {
    const track = await prisma.musicTrack.create({
      data: {
        title: 'Immortals',
        artist: 'Fall out Boy',
        album: 'American Beauty/American Psycho',
        duration: 189,
        provider: Provider.SPOTIFY,
        providerId: 'spotify_track_3Te8uLyit6X3ncNW8Fp3K2',
        url: 'https://open.spotify.com/track/3Te8uLyit6X3ncNW8Fp3K2',
        coverImageUrl:
          'https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e023cf1c1dbcfa3f1ab7282719b',
      },
    });

    assert.ok(track.id);
    assert.equal(track.title, 'Immortals');
  } catch (error) {
    console.error(
      '[LOG ECHEC] Erreur lors de la création de la MusicTrack :',
      error,
    );
    throw error;
  }
});

test("Model Playlist & PlaylistMember : Création et attribution d'un rôle", async () => {
  try {
    const owner = await prisma.user.create({
      data: { email: 'owner@example.com', name: 'Owner User' },
    });

    const memberUser = await prisma.user.create({
      data: { email: 'member@example.com', name: 'Member User' },
    });

    const playlist = await prisma.playlist.create({
      data: {
        title: 'Ma Playlist Pop',
        isPublic: true,
        ownerId: owner.id,
      },
    });

    const membership = await prisma.playlistMember.create({
      data: {
        playlistId: playlist.id,
        userId: memberUser.id,
        role: PlaylistMemberRole.COLLABORATOR,
      },
    });

    assert.equal(playlist.title, 'Ma Playlist Pop');
    assert.equal(membership.role, PlaylistMemberRole.COLLABORATOR);
  } catch (error) {
    console.error(
      '[LOG ECHEC] Erreur lors de la création de la Playlist/Member :',
      error,
    );
    throw error;
  }
});

// --- TESTS DES CAS AUX LIMITES AVEC LOGS D'ÉCHEC ---

test("Edge Case User : Contrainte d'unicité sur l'email", async () => {
  await prisma.user.create({
    data: { email: 'duplicate@example.com', name: 'User 1' },
  });

  try {
    await prisma.user.create({
      data: { email: 'duplicate@example.com', name: 'User 2' },
    });
    // Si la ligne du dessus n'a pas levé d'erreur, le test échoue
    console.error(
      "[LOG ECHEC] La contrainte d'unicité sur l'email a été ignorée (double création acceptée) !",
    );
    assert.fail("La création d'un email en doublon aurait dû échouer.");
  } catch (error: any) {
    if (error.code === 'ERR_ASSERTION') throw error;
    console.log(
      "[LOG SUCCÈS ATTENDU] L'échec d'unicité email a bien été intercepté :",
      error.message,
    );
    assert.equal(error.code, 'P2002'); // Code d'erreur d'unicité Prisma
  }
});

test('Edge Case MusicTrackVote : Blocage du double vote', async () => {
  const user = await prisma.user.create({
    data: { email: 'voter@example.com', name: 'Voter' },
  });

  const track = await prisma.musicTrack.create({
    data: {
      title: 'What Goes Around.../...Comes Around (Interlude)',
      artist: 'Muse',
      album: 'FutureSex/LoveSounds',
      duration: 449,
      provider: Provider.SPOTIFY,
      providerId: 'spotify_track_4ZrEjG3Vef85NTve8ptC9Q',
      url: 'https://open.spotify.com/track/4ZrEjG3Vef85NTve8ptC9Q',
    },
  });

  const playlist = await prisma.playlist.create({
    data: { title: 'Justin Timberlake', ownerId: user.id },
  });

  const item = await prisma.playlistItem.create({
    data: {
      playlistId: playlist.id,
      trackId: track.id,
      addedById: user.id,
      position: 1,
    },
  });

  await prisma.musicTrackVote.create({
    data: { itemId: item.id, userId: user.id, playlistId: playlist.id },
  });

  try {
    await prisma.musicTrackVote.create({
      data: { itemId: item.id, userId: user.id, playlistId: playlist.id },
    });
    console.error(
      "[LOG ECHEC] Le double vote a été autorisé alors qu'il devait être bloqué !",
    );
    assert.fail('Le double vote aurait dû échouer.');
  } catch (error: any) {
    if (error.code === 'ERR_ASSERTION') throw error;
    console.log(
      '[LOG SUCCÈS ATTENDU] Le double vote a bien été bloqué par Prisma :',
      error.message,
    );
    assert.equal(error.code, 'P2002');
  }
});

test("Edge Case Cascade Delete : La suppression d'une playlist nettoie les items et votes", async () => {
  try {
    const user = await prisma.user.create({
      data: { email: 'cleaner@example.com', name: 'Cleaner' },
    });

    const track = await prisma.musicTrack.create({
      data: {
        title: 'Song',
        artist: 'Artist',
        duration: 180,
        provider: Provider.SPOTIFY,
        providerId: 'sp_1',
        url: 'https://spotify.com/1',
      },
    });

    const playlist = await prisma.playlist.create({
      data: { title: 'Temporary Playlist', ownerId: user.id },
    });

    const item = await prisma.playlistItem.create({
      data: {
        playlistId: playlist.id,
        trackId: track.id,
        addedById: user.id,
        position: 1,
      },
    });

    await prisma.musicTrackVote.create({
      data: { itemId: item.id, userId: user.id, playlistId: playlist.id },
    });

    await prisma.playlist.delete({ where: { id: playlist.id } });

    const itemCount = await prisma.playlistItem.count({
      where: { playlistId: playlist.id },
    });
    const voteCount = await prisma.musicTrackVote.count({
      where: { itemId: item.id },
    });

    assert.equal(itemCount, 0);
    assert.equal(voteCount, 0);
  } catch (error) {
    console.error(
      '[LOG ECHEC] Erreur lors du test de suppression en cascade :',
      error,
    );
    throw error;
  }
});
