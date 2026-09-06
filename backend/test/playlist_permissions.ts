import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PlaylistMemberRole, Provider } from '@prisma/client';

import prisma from '../src/prisma';
import { PlaylistService } from '../src/services/playlistService';

describe('Playlist permissions', () => {
  let ownerId: string;
  let collaboratorId: string;
  let voterId: string;
  let outsiderId: string;

  let playlistId: string;
  let trackId: string;
  let itemId: string;

  before(async () => {
    // Nettoyage
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();

    // Utilisateurs
    const owner = await prisma.user.create({
      data: {
        email: 'owner@test.com',
        name: 'Owner',
      },
    });

    const collaborator = await prisma.user.create({
      data: {
        email: 'collaborator@test.com',
        name: 'Collaborator',
      },
    });

    const voter = await prisma.user.create({
      data: {
        email: 'voter@test.com',
        name: 'Voter',
      },
    });

    const outsider = await prisma.user.create({
      data: {
        email: 'outsider@test.com',
        name: 'Outsider',
      },
    });

    ownerId = owner.id;
    collaboratorId = collaborator.id;
    voterId = voter.id;
    outsiderId = outsider.id;

    // Playlist privée
    const playlist = await prisma.playlist.create({
      data: {
        title: 'Private Playlist',
        isPublic: false,
        ownerId,
      },
    });

    playlistId = playlist.id;

    // Membres
    await prisma.playlistMember.create({
      data: {
        playlistId,
        userId: collaboratorId,
        role: PlaylistMemberRole.COLLABORATOR,
      },
    });

    await prisma.playlistMember.create({
      data: {
        playlistId,
        userId: voterId,
        role: PlaylistMemberRole.VOTER,
      },
    });

    // Track
    const track = await prisma.musicTrack.create({
      data: {
        title: 'Test Track',
        artist: 'Test Artist',
        duration: 200,
        provider: Provider.DEEZER,
        providerId: 'permission-test-track',
        url: 'https://deezer.com/test',
      },
    });

    trackId = track.id;

    const item = await prisma.playlistItem.create({
      data: {
        playlistId,
        trackId,
        addedById: ownerId,
        position: 1,
      },
    });

    itemId = item.id;
  });

  after(async () => {
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.musicTrack.deleteMany();
    await prisma.user.deleteMany();

    await prisma.$disconnect();
  });

  it('OWNER peut voir une playlist privée', async () => {
    const playlist =
      await PlaylistService.getPlaylistWithtracks(
        playlistId,
        ownerId,
      );

    assert.ok(playlist);
  });

  it('COLLABORATOR peut voir une playlist privée', async () => {
    const playlist =
      await PlaylistService.getPlaylistWithtracks(
        playlistId,
        collaboratorId,
      );

    assert.ok(playlist);
  });

  it('VOTER peut voir une playlist privée', async () => {
    const playlist =
      await PlaylistService.getPlaylistWithtracks(
        playlistId,
        voterId,
      );

    assert.ok(playlist);
  });

  it('un utilisateur extérieur ne peut pas voir une playlist privée', async () => {
    await assert.rejects(
      PlaylistService.getPlaylistWithtracks(
        playlistId,
        outsiderId,
      ),
      /Unauthorized/,
    );
  });

  it('COLLABORATOR peut ajouter un morceau', async () => {
    const secondTrack = await prisma.musicTrack.create({
      data: {
        title: 'Second Track',
        artist: 'Test Artist',
        duration: 180,
        provider: Provider.DEEZER,
        providerId: 'permission-test-track-2',
        url: 'https://deezer.com/test2',
      },
    });

    const item = await PlaylistService.addTrackToPlaylist(
      playlistId,
      secondTrack.id,
      collaboratorId,
    );

    assert.ok(item);
  });

  it('VOTER ne peut pas ajouter un morceau', async () => {
    await assert.rejects(
      PlaylistService.addTrackToPlaylist(
        playlistId,
        trackId,
        voterId,
      ),
      /Unauthorized/,
    );
  });

  it('VOTER peut voter', async () => {
    const result = await PlaylistService.addVoteToTrack(
      playlistId,
      itemId,
      voterId,
    );

    assert.ok(result);
  });

  it('un utilisateur extérieur ne peut pas voter dans une playlist privée', async () => {
    await assert.rejects(
      PlaylistService.addVoteToTrack(
        playlistId,
        itemId,
        outsiderId,
      ),
      /Unauthorized/,
    );
  });
});