import { Response } from 'express';
import { AuthRequest } from '../authMiddleware';
import { PlaylistService } from '../services/playlistService';
import { TrackService } from '../services/trackService';
import { getIO, revalidateRoom } from '../socket';
import { fail } from '../httpErrors';

// L'identité vient toujours du jeton vérifié par AuthMiddleware, jamais du corps de la requête.
const uid = (req: AuthRequest) => req.user!.userId;

export class PlaylistController {
  static async create(req: AuthRequest, res: Response) {
    try {
      const { title, isPublic } = req.body;
      const playlist = await PlaylistService.createPlaylist(title, isPublic, uid(req));
      return res.status(201).json(playlist);
    } catch (error) {
      return fail(res, error, { fallback: 'Erreur lors de la création' });
    }
  }

  static async delete(req: AuthRequest, res: Response) {
    try {
      await PlaylistService.deletePlaylist(String(req.params.playlistId), uid(req));
      return res.status(200).json({ message: 'Playlist supprimée' });
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la suppression',
        unauthorized: 'Seul le propriétaire peut supprimer la playlist.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async update(req: AuthRequest, res: Response) {
    try {
      const playlistId = String(req.params.playlistId);
      const { title, isPublic } = req.body;
      const updated = await PlaylistService.updatePlaylist(
        playlistId,
        title,
        isPublic,
        uid(req),
      );
      // Une playlist devenue privée ne doit plus diffuser à ceux qui n'y ont plus accès.
      await revalidateRoom(playlistId);
      return res.status(200).json(updated);
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la mise à jour',
        unauthorized: 'Seul le propriétaire peut modifier la playlist.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async addMember(req: AuthRequest, res: Response) {
    try {
      const { email, role } = req.body;
      const member = await PlaylistService.addMemberToPlaylist(
        String(req.params.playlistId),
        email,
        role,
        uid(req),
      );
      return res.status(200).json(member);
    } catch (error) {
      return fail(res, error, {
        fallback: "Erreur lors de l'ajout du membre.",
        unauthorized: 'Seul le propriétaire peut gérer les membres.',
        notFound: 'Playlist ou utilisateur introuvable.',
      });
    }
  }

  static async removeMember(req: AuthRequest, res: Response) {
    try {
      const playlistId = String(req.params.playlistId);
      await PlaylistService.removeMemberFromPlaylist(
        playlistId,
        String(req.params.userId),
        uid(req),
      );
      // Le membre retiré quitte immédiatement la room : il ne reçoit plus les événements.
      await revalidateRoom(playlistId);
      return res.status(200).json({ message: 'Membre supprimé.' });
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la suppression du membre.',
        unauthorized: 'Seul le propriétaire peut gérer les membres.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async addTrack(req: AuthRequest, res: Response) {
    try {
      const playlistId = String(req.params.playlistId);

      // Droit d'édition vérifié avant d'écrire quoi que ce soit en base.
      const access = await PlaylistService.getPlaylistAccess(playlistId, uid(req));
      if (!PlaylistService.canEditPlaylist(access.playlist.isPublic, access.role)) {
        throw new Error('Unauthorized');
      }

      const track = await TrackService.findOrCreateTrack(req.body);
      const item = await PlaylistService.addTrackToPlaylist(playlistId, track.id, uid(req));

      getIO().to(`playlist:${playlistId}`).emit('track_added', {
        playlistId,
        track: item,
      });

      return res.status(201).json(item);
    } catch (error) {
      return fail(res, error, {
        fallback: "Erreur lors de l'ajout du morceau à la playlist",
        unauthorized: 'Vous ne pouvez pas modifier cette playlist.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async removeTrack(req: AuthRequest, res: Response) {
    try {
      const playlistId = String(req.params.playlistId);
      const trackId = String(req.params.trackId);
      await PlaylistService.removeTrackFromPlaylist(playlistId, trackId, uid(req));

      getIO().to(`playlist:${playlistId}`).emit('track_removed', { playlistId, trackId });

      return res.status(200).json({ message: 'Morceau supprimé' });
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la suppression du morceau',
        unauthorized: 'Vous ne pouvez pas modifier cette playlist.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async addVoteToTrack(req: AuthRequest, res: Response) {
    try {
      const playlistId = String(req.params.playlistId);
      const itemId = String(req.params.itemId);
      const userId = uid(req);

      const result = await PlaylistService.addVoteToTrack(playlistId, itemId, userId);
      const room = getIO().to(`playlist:${playlistId}`);

      room.emit(result.hasRemoved ? 'remove_vote_from_track' : 'add_vote_to_track', {
        playlistId,
        itemId,
        userId,
      });
      if (result.hasReordered) {
        room.emit('track_reordered', { playlistId, items: result.items });
      }

      return res.status(200).json({ success: true, items: result.items });
    } catch (error) {
      return voteFail(res, error, 'Erreur lors du vote');
    }
  }

  static async removeVoteFromTrack(req: AuthRequest, res: Response) {
    try {
      const playlistId = String(req.params.playlistId);
      const itemId = String(req.params.itemId);
      const userId = uid(req);

      const result = await PlaylistService.removeVoteFromTrack(playlistId, itemId, userId);
      const room = getIO().to(`playlist:${playlistId}`);

      room.emit('remove_vote_from_track', { playlistId, itemId, userId });
      if (result.hasReordered) {
        room.emit('track_reordered', { playlistId, items: result.items });
      }

      return res.status(200).json({ success: true, items: result.items });
    } catch (error) {
      return voteFail(res, error, 'Erreur lors de la suppression du vote');
    }
  }

  static async getPlaylistWithtracks(req: AuthRequest, res: Response) {
    try {
      const playlist = await PlaylistService.getPlaylistWithtracks(
        String(req.params.playlistId),
        uid(req),
      );
      return res.status(200).json(playlist);
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la récupération',
        unauthorized: 'Accès interdit.',
        notFound: 'Playlist introuvable.',
      });
    }
  }

  static async getMembers(req: AuthRequest, res: Response) {
    try {
      const members = await PlaylistService.getPlaylistMembers(
        String(req.params.playlistId),
        uid(req),
      );
      return res.status(200).json(members);
    } catch (error) {
      return fail(res, error, {
        fallback: 'Erreur lors de la récupération des membres.',
        unauthorized: 'Seul le propriétaire peut voir les membres.',
        notFound: 'Playlist introuvable.',
      });
    }
  }
}

// Les réponses de vote gardent le champ `success` attendu par le mobile.
function voteFail(res: Response, error: any, fallback: string) {
  return fail(res, error, {
    fallback,
    extra: { success: false },
    unauthorized: 'Vous ne pouvez pas voter dans cette playlist.',
    notFound: 'Morceau ou vote introuvable dans cette playlist.',
  });
}
