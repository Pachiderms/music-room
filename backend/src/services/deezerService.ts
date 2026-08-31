import axios from 'axios';
import { Provider } from '../../generated/prisma';

export interface ExternalTrackDTO {
  title: string;
  artist: string;
  album: string;
  duration: number;
  provider: Provider;
  providerId: string;
  url: string;
  coverImageUrl?: string;
}

export class DeezerService {
  private static BASE_URL = 'https://api.deezer.com';

  static async searchTracks(query: string): Promise<ExternalTrackDTO[]> {
    if (!query) return [];

    const response = await axios.get(`${this.BASE_URL}/search`, {
      params: { q: query, limit: 20 },
    });

    return response.data.data.map((track: any) => ({
      title: track.title,
      artist: track.artist.name,
      album: track.album.title,
      duration: track.duration,
      provider: Provider.DEEZER,
      providerId: track.id.toString(),
      url: track.link,
      coverImageUrl: track.album.cover_medium,
    }));
  }
}
