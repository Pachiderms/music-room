import { error } from 'console';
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

  static async addMemberToPlaylist(playlistId: string, userId: string) {
    return prisma.playlistMember.create({
      data: {
        playlistId,
        userId,
      },
    });
  }

  static async removeMemberFromPlaylist(playlistId: string, userId: string) {
    return prisma.playlistMember.deleteMany({
      where: {
        playlistId,
        userId,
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

  static async deletePlaylist(playlistId: string, userId: string) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId !== userId) {
      throw new Error('Unauthorized');
    }

    return prisma.playlist.delete({
      where: { id: playlistId },
    });
  }

  static async updatePlaylist(
    playlistId: string,
    title: string,
    isPublic: boolean,
    userId: string,
  ) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId !== userId) {
      throw new Error('Unauthorized');
    }

    return prisma.playlist.update({
      where: { id: playlistId },
      data: { title, isPublic },
    });
  }

  static async removeTrackFromPlaylist(
    playlistId: string,
    trackId: string,
    userId: string,
  ) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId !== userId) {
      throw new Error('Unauthorized');
    }

    return prisma.playlistItem.deleteMany({
      where: { playlistId, trackId },
    });
  }

  static async addVoteToTrack(
    playlistId: string,
    itemId: string,
    userId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const existingVoteOnTrack = await tx.musicTrackVote.findUnique({
        where: { itemId_userId: { itemId, userId } },
      });

      let hasRemoved = false;

      if (existingVoteOnTrack) {
        await tx.musicTrackVote.delete({
          where: { itemId_userId: { itemId, userId } },
        });
        hasRemoved = true;
      } else {
        await tx.musicTrackVote.deleteMany({
          where: {
            playlistId,
            userId,
          },
        });

        await tx.musicTrackVote.create({
          data: { playlistId, itemId, userId },
        });
      }

      const currentItems = await tx.playlistItem.findMany({
        where: { playlistId },
        select: { id: true, position: true },
      });

      const sortedItems = await tx.playlistItem.findMany({
        where: { playlistId },
        include: { track: true, votes: true },
        orderBy: [{ votes: { _count: 'desc' } }, { createdAt: 'asc' }],
      });

      let hasReordered = false;

      for (let index = 0; index < sortedItems.length; index++) {
        const item = sortedItems[index];
        const newPosition = index + 1;
        const oldPosition = currentItems.find(
          (i) => i.id === item.id,
        )?.position;

        if (oldPosition !== newPosition) {
          hasReordered = true;

          await tx.playlistItem.update({
            where: { id: item.id },
            data: { position: newPosition },
          });
          item.position = newPosition;
        }
      }

      return {
        hasRemoved,
        hasReordered,
        items: sortedItems,
      };
    });
  }

  static async removeVoteFromTrack(
    playlistId: string,
    itemId: string,
    userId: string,
  ) {
    return prisma.$transaction(async (tx) => {
      const existingVote = await tx.musicTrackVote.findUnique({
        where: { itemId_userId: { itemId, userId } },
      });

      if (existingVote) {
        await tx.musicTrackVote.delete({
          where: { itemId_userId: { itemId: existingVote.itemId, userId } },
        });
      } else {
        throw new Error('Vote not found');
      }

      const currentItems = await tx.playlistItem.findMany({
        where: { playlistId },
        select: { id: true, position: true },
      });

      const sortedItems = await tx.playlistItem.findMany({
        where: { playlistId },
        include: { track: true, votes: true },
        orderBy: [{ votes: { _count: 'desc' } }, { createdAt: 'asc' }],
      });

      let hasReordered = false;

      for (let index = 0; index < sortedItems.length; index++) {
        const item = sortedItems[index];
        const newPosition = index + 1;
        const oldPosition = currentItems.find(
          (i) => i.id === item.id,
        )?.position;

        if (oldPosition !== newPosition) {
          hasReordered = true;

          await tx.playlistItem.update({
            where: { id: item.id },
            data: { position: newPosition },
          });
          item.position = newPosition;
        }
      }

      return {
        hasReordered,
        items: sortedItems,
      };
    });
  }

  static async getPlaylistWithTracks(playlistId: string) {
    return prisma.playlist.findUnique({
      where: { id: playlistId },
      include: {
        items: {
          orderBy: { position: 'asc' },
          include: { track: true, votes: true },
        },
      },
    });
  }
}
