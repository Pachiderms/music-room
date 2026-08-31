import prisma from '../prisma';

export class PlaylistService {
  static async createPlaylist(
    title: string,
    isPublic: boolean,
    ownerId: string,
  ) {
    return prisma.playlist.create({
      data: {
        title,
        isPublic,
        ownerId,
      },
    });
  }

  static async addTrackToPlaylist(
    playlistId: string,
    trackId: string,
    addedById: string,
  ) {
    const lastItem = await prisma.playlistItem.findFirst({
      where: { playlistId },
      orderBy: { position: 'desc' },
    });

    const position = lastItem ? lastItem.position + 1 : 1;

    return prisma.playlistItem.create({
      data: {
        playlistId,
        trackId,
        addedById,
        position,
      },
      include: { track: true },
    });
  }

  static async getPlaylistById(playlistId: string) {
    return prisma.playlist.findUnique({
      where: { id: playlistId },
      include: {
        items: {
          orderBy: { position: 'asc' },
          include: { track: true, votes: true },
        },
        members: { include: { user: true } },
      },
    });
  }
}
