import prisma from '../prisma';
import { DeezerService, ExternalTrackDTO } from './deezerService';

export class TrackService {
  // Recherche en direct via Deezer
  static async searchExternal(query: string) {
    return DeezerService.searchTracks(query);
  }

  // Sauvegarde un morceau en BDD s'il n'existe pas encore (Upsert)
  static async findOrCreateTrack(data: ExternalTrackDTO) {
    return prisma.musicTrack.upsert({
      where: {
        providerId_provider: {
          providerId: data.providerId,
          provider: data.provider,
        },
      },
      update: {},
      create: {
        title: data.title,
        artist: data.artist,
        album: data.album,
        duration: data.duration,
        provider: data.provider,
        providerId: data.providerId,
        url: data.url,
        coverImageUrl: data.coverImageUrl,
      },
    });
  }
}
