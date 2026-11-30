import prisma from '../prisma';
import { PlaylistMemberRole } from '@prisma/client';

export class PlaylistService {
  static async getPlaylistAccess(
    playlistId: string,
    userId: string,
  ) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId === userId) {
      return {
        playlist,
        role: PlaylistMemberRole.OWNER,
      };
    }

    const member = await prisma.playlistMember.findUnique({
      where: {
        playlistId_userId: {
          playlistId,
          userId,
        },
      },
    });

    return {
      playlist,
      role: member?.role ?? null,
    };
  }

  static canViewPlaylist(
    isPublic: boolean,
    role: PlaylistMemberRole | null,
  ) {
    return isPublic || role !== null;
  }

  static canEditPlaylist(
    isPublic: boolean,
    role: PlaylistMemberRole | null,
  ) {
    if (role === PlaylistMemberRole.OWNER) {
      return true;
    }

    if (role === PlaylistMemberRole.COLLABORATOR) {
      return true;
    }

    if (role === PlaylistMemberRole.VOTER) {
      return false;
    }

    return isPublic;
  }

  static canVote(
    isPublic: boolean,
    role: PlaylistMemberRole | null,
  ) {
    return isPublic || role !== null;
  }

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

  static async addMemberToPlaylist(
    playlistId: string,
    email: string,
    role: PlaylistMemberRole,
    ownerId: string,
  ) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId !== ownerId) {
      throw new Error('Unauthorized');
    }

    if (
      role !== PlaylistMemberRole.COLLABORATOR &&
      role !== PlaylistMemberRole.VOTER
    ) {
      throw new Error('Invalid role');
    }

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new Error('User not found');
    }

    if (user.id === ownerId) {
      throw new Error('Owner cannot be added as member');
    }

    return prisma.playlistMember.upsert({
      where: {
        playlistId_userId: {
          playlistId,
          userId: user.id,
        },
      },
      update: {
        role,
      },
      create: {
        playlistId,
        userId: user.id,
        role,
      },
    });
  }

  static async removeMemberFromPlaylist(
    playlistId: string,
    memberId: string,
    ownerId: string,
  ) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId !== ownerId) {
      throw new Error('Unauthorized');
    }

    return prisma.playlistMember.deleteMany({
      where: {
        playlistId,
        userId: memberId,
      },
    });
  }

  static async addTrackToPlaylist(
    playlistId: string,
    trackId: string,
    addedById: string,
  ) {
    const access = await this.getPlaylistAccess(
      playlistId,
      addedById,
    );

    if (!this.canEditPlaylist(
      access.playlist.isPublic,
      access.role,
    )) {
      throw new Error('Unauthorized');
    }

    const lastItem = await prisma.playlistItem.findFirst({
      where: { playlistId },
      orderBy: { position: 'desc' },
    });

    const position = lastItem ? lastItem.position + 1 : 1;

    try {
      return await prisma.playlistItem.create({
        data: {
          playlistId,
          trackId,
          addedById,
          position,
        },
        include: {
          track: true,
        },
      });
    } catch (error: any) {
      // Contrainte unique (playlistId, trackId) : le morceau est déjà dans la playlist,
      // y compris si deux ajouts simultanés ont passé la vérification en même temps.
      if (error?.code === 'P2002') {
        throw new Error('Track already in playlist');
      }
      throw error;
    }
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
    const access = await this.getPlaylistAccess(
      playlistId,
      userId,
    );

    if (!this.canEditPlaylist(
      access.playlist.isPublic,
      access.role,
    )) {
      throw new Error('Unauthorized');
    }

    return prisma.playlistItem.deleteMany({
      where: {
        playlistId,
        trackId,
      },
    });
  }

  static async addVoteToTrack(
    playlistId: string,
    itemId: string,
    userId: string,
  ) {
    const access = await this.getPlaylistAccess(
      playlistId,
      userId,
    );

    if (!this.canVote(
      access.playlist.isPublic,
      access.role,
    )) {
      throw new Error('Unauthorized');
    }

    return prisma.$transaction(async (tx) => {
      const item = await tx.playlistItem.findFirst({
        where: {
          id: itemId,
          playlistId,
        },
      });

      if (!item) {
        throw new Error('Playlist item not found');
      }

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
    const access = await this.getPlaylistAccess(
      playlistId,
      userId,
    );

    if (!this.canVote(
      access.playlist.isPublic,
      access.role,
    )) {
      throw new Error('Unauthorized');
    }

    return prisma.$transaction(async (tx) => {
      const item = await tx.playlistItem.findFirst({
        where: {
          id: itemId,
          playlistId,
        },
      });

      if (!item) {
        throw new Error('Playlist item not found');
      }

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

  static async getPlaylistWithtracks(
    playlistId: string,
    userId: string,
  ) {
    const access = await this.getPlaylistAccess(
      playlistId,
      userId,
    );

    if (!this.canViewPlaylist(
      access.playlist.isPublic,
      access.role,
    )) {
      throw new Error('Unauthorized');
    }

    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
      include: {
        items: {
          orderBy: { position: 'asc' },
          include: {
            track: true,
            votes: true,
          },
        },
      },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    return {
      ...playlist,
      role: access.role,
    };
  }

  static async getPlaylistMembers(
    playlistId: string,
    ownerId: string,
  ) {
    const playlist = await prisma.playlist.findUnique({
      where: { id: playlistId },
      select: {
        ownerId: true,
        owner: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    if (!playlist) {
      throw new Error('Playlist not found');
    }

    if (playlist.ownerId !== ownerId) {
      throw new Error('Unauthorized');
    }

    const members = await prisma.playlistMember.findMany({
      where: { playlistId },
      orderBy: { joinedAt: 'asc' },
      select: {
        id: true,
        role: true,
        joinedAt: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    return {
      owner: playlist.owner,
      members,
    };
  }
}
