import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { PlaylistMemberRole } from '@prisma/client';

import prisma from '../src/prisma';
import { PlaylistService } from '../src/services/playlistService';

describe('Gestion des membres : réservée au propriétaire', () => {
  let ownerId: string;
  let collabId: string;
  let outsiderId: string;
  let targetId: string;
  let playlistId: string;

  before(async () => {
    await prisma.musicTrackVote.deleteMany();
    await prisma.playlistItem.deleteMany();
    await prisma.playlistMember.deleteMany();
    await prisma.playlist.deleteMany();
    await prisma.user.deleteMany();

    const mk = (n: string) =>
      prisma.user.create({ data: { email: `${n}@members.test`, name: n } });
    const [owner, collab, outsider, target] = await Promise.all([
      mk('owner'), mk('collab'), mk('outsider'), mk('target'),
    ]);
    ownerId = owner.id;
    collabId = collab.id;
    outsiderId = outsider.id;
    targetId = target.id;

    const playlist = await prisma.playlist.create({
      data: { title: 'Membres', ownerId, isPublic: true },
    });
    playlistId = playlist.id;
    await prisma.playlistMember.create({
      data: { playlistId, userId: collabId, role: PlaylistMemberRole.COLLABORATOR },
    });
  });

  after(async () => {
    await prisma.playlistMember.deleteMany();
  });

  const memberCount = () => prisma.playlistMember.count({ where: { playlistId } });

  it('le propriétaire ajoute un membre', async () => {
    await PlaylistService.addMemberToPlaylist(
      playlistId, 'target@members.test', PlaylistMemberRole.VOTER, ownerId,
    );
    const m = await prisma.playlistMember.findUniqueOrThrow({
      where: { playlistId_userId: { playlistId, userId: targetId } },
    });
    assert.equal(m.role, PlaylistMemberRole.VOTER);
  });

  it('un étranger ne peut pas ajouter de membre', async () => {
    const before = await memberCount();
    await assert.rejects(
      PlaylistService.addMemberToPlaylist(
        playlistId, 'outsider@members.test', PlaylistMemberRole.COLLABORATOR, outsiderId,
      ),
      /Unauthorized/,
    );
    assert.equal(await memberCount(), before);
  });

  it('un collaborateur ne peut pas ajouter de membre', async () => {
    const before = await memberCount();
    await assert.rejects(
      PlaylistService.addMemberToPlaylist(
        playlistId, 'outsider@members.test', PlaylistMemberRole.COLLABORATOR, collabId,
      ),
      /Unauthorized/,
    );
    assert.equal(await memberCount(), before);
  });

  it('un collaborateur ne peut pas retirer un membre', async () => {
    const before = await memberCount();
    await assert.rejects(
      PlaylistService.removeMemberFromPlaylist(playlistId, targetId, collabId),
      /Unauthorized/,
    );
    assert.equal(await memberCount(), before);
  });

  it('un étranger ne peut pas lister les membres', async () => {
    await assert.rejects(
      PlaylistService.getPlaylistMembers(playlistId, outsiderId),
      /Unauthorized/,
    );
  });

  it('un collaborateur ne peut pas lister les membres', async () => {
    await assert.rejects(
      PlaylistService.getPlaylistMembers(playlistId, collabId),
      /Unauthorized/,
    );
  });

  it('le rôle OWNER ne peut pas être attribué', async () => {
    await assert.rejects(
      PlaylistService.addMemberToPlaylist(
        playlistId, 'outsider@members.test', 'OWNER' as PlaylistMemberRole, ownerId,
      ),
      /Invalid role/,
    );
  });

  it('le propriétaire ne peut pas s\'ajouter comme membre', async () => {
    await assert.rejects(
      PlaylistService.addMemberToPlaylist(
        playlistId, 'owner@members.test', PlaylistMemberRole.VOTER, ownerId,
      ),
      /Owner cannot be added/,
    );
  });

  it('le propriétaire retire un membre', async () => {
    const before = await memberCount();
    await PlaylistService.removeMemberFromPlaylist(playlistId, targetId, ownerId);
    assert.equal(await memberCount(), before - 1);
  });
});
