import { randomUUID } from 'node:crypto';
import prisma from '../prisma';
import { DeezerService, ExternalTrackDTO } from './deezerService';

export class TrackService {
  // Recherche en direct via Deezer
  static async searchExternal(query: string) {
    return DeezerService.searchTracks(query);
  }

  // Sauvegarde un morceau en DB s'il n'existe pas encore. Un seul INSERT ... ON CONFLICT
  // atomique : deux appels simultanés pour le même morceau ne peuvent ni créer de doublon ni
  // échouer sur la contrainte unique (providerId, provider). Le `upsert` de Prisma n'offre pas
  // cette garantie sous concurrence (il lit puis écrit) : mesuré, 20 appels simultanés échouent.
  static async findOrCreateTrack(data: ExternalTrackDTO) {
    await prisma.$executeRaw`
      INSERT INTO "MusicTrack"
        ("id", "title", "artist", "album", "duration", "provider", "providerId", "url", "coverImageUrl")
      VALUES
        (${randomUUID()}, ${data.title}, ${data.artist}, ${data.album}, ${data.duration},
         ${data.provider}::"Provider", ${data.providerId}, ${data.url}, ${data.coverImageUrl ?? null})
      ON CONFLICT ("providerId", "provider") DO NOTHING`;

    // Le morceau existe forcément maintenant (créé par nous ou par un appel concurrent).
    return prisma.musicTrack.findUniqueOrThrow({
      where: {
        providerId_provider: {
          providerId: data.providerId,
          provider: data.provider,
        },
      },
    });
  }
}
