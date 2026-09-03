import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import prisma from '../src/prisma';
import { TrackService } from '../src/services/trackService';
import { ExternalTrackDTO } from '../src/services/deezerService';

enum Provider {
  DEEZER = 'DEEZER',
  SPOTIFY = 'SPOTIFY',
  APPLE_MUSIC = 'APPLE_MUSIC',
  YOUTUBE = 'YOUTUBE',
}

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

describe('TrackService avec ExternalTrackDTO', () => {
  before(async () => {
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.musicTrack.deleteMany();
  });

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
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.musicTrack.deleteMany();
  });

  after(async () => {
    await cleanDatabase();
    await prisma.$disconnect();
  });

  describe('findOrCreateTrack', () => {
    it("devrait créer une track à partir d'un ExternalTrackDTO", async () => {
      const testName = 'Création via ExternalTrackDTO';
      const trackData: ExternalTrackDTO = {
        title: 'Harder, Better, Faster, Stronger',
        artist: 'Daft Punk',
        album: 'Discovery',
        duration: 224,
        provider: Provider.DEEZER,
        providerId: '3135556',
        url: 'https://www.deezer.com/track/3135556',
        coverImageUrl: 'https://api.deezer.com/album/302127/image',
      };

      try {
        logTest(`Exécution: ${testName}`, trackData);
        const track = await TrackService.findOrCreateTrack(trackData);

        logTest('Track en DB:', track);

        assert.ok(track.id);
        assert.equal(track.providerId, trackData.providerId);
        assert.equal(track.title, trackData.title);
        assert.equal(track.artist, trackData.artist);

        const count = await prisma.musicTrack.count();
        assert.equal(count, 1);

        logTest(`✅ [SUCCESS] ${testName}`);
      } catch (error) {
        logError(testName, error);
        throw error;
      }
    });

    it('devrait éviter les doublons lors de deux appels avec le même providerId', async () => {
      const testName = 'Détection des doublons ExternalTrackDTO';
      const trackData: ExternalTrackDTO = {
        title: 'One More Time',
        artist: 'Daft Punk',
        album: 'Discovery',
        duration: 320,
        provider: Provider.DEEZER,
        providerId: '3135555',
        url: 'https://www.deezer.com/track/3135555',
        coverImageUrl: 'https://api.deezer.com/album/302127/image',
      };

      try {
        logTest(`Exécution: ${testName}`);
        const track1 = await TrackService.findOrCreateTrack(trackData);
        const track2 = await TrackService.findOrCreateTrack(trackData);

        assert.equal(track1.id, track2.id);

        const count = await prisma.musicTrack.count();
        assert.equal(count, 1);

        logTest(`✅ [SUCCESS] ${testName}`);
      } catch (error) {
        logError(testName, error);
        throw error;
      }
    });
  });
});
