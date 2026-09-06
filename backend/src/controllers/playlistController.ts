import { Request, Response } from 'express';
import { PlaylistService } from '../services/playlistService';
import { TrackService } from '../services/trackService';
import { getIO } from '../socket';

export class PlaylistController {
  static async create(req: Request, res: Response) {
    try {
      const { title, isPublic } = req.body;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const playlist = await PlaylistService.createPlaylist(
        title,
        isPublic,
        userId,
      );
      return res.status(201).json(playlist);
    } catch (error) {
      console.error("Détail de l'erreur de création de playlist :", error);
      return res.status(500).json({ error: 'Erreur lors de la création' });
    }
  }

  static async delete(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      await PlaylistService.deletePlaylist(String(playlistId), String(userId));
      return res.status(200).json({ message: 'Playlist supprimée' });
    } catch (error) {
      return res.status(500).json({ error: 'Erreur lors de la suppression' });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;
      const { title, isPublic } = req.body;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const updatedPlaylist = await PlaylistService.updatePlaylist(
        String(playlistId),
        title,
        isPublic,
        String(userId),
      );

      return res.status(200).json(updatedPlaylist);
    } catch (error) {
      return res.status(500).json({ error: 'Erreur lors de la mise à jour' });
    }
  }

  static async joinPlaylist(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      await PlaylistService.addMemberToPlaylist(
        String(playlistId),
        String(userId),
      );
      getIO()
        .to(`playlist:${playlistId}`)
        .emit('join_playlist', {
          playlistId: String(playlistId),
          userId: String(userId),
        });
      return res.status(200).json({ message: 'Rejoint la playlist' });
    } catch (error) {
      return res.status(500).json({ error: 'Erreur lors de la jointure' });
    }
  }

  static async leavePlaylist(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      await PlaylistService.removeMemberFromPlaylist(
        String(playlistId),
        String(userId),
      );
      getIO()
        .to(`playlist:${playlistId}`)
        .emit('leave_playlist', {
          playlistId: String(playlistId),
          userId: String(userId),
        });
      return res.status(200).json({ message: 'Quitte la playlist' });
    } catch (error) {
      return res.status(500).json({ error: 'Erreur lors de la sortie' });
    }
  }

  static async addTrack(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;
      const trackData = req.body;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const track = await TrackService.findOrCreateTrack(trackData);
      const item = await PlaylistService.addTrackToPlaylist(
        String(playlistId),
        track.id,
        String(userId),
      );

      getIO()
        .to(`playlist:${playlistId}`)
        .emit('track_added', {
          playlistId: String(playlistId),
          track: item,
        });

      return res.status(201).json(item);
    } catch (error: any) {
      console.error(
        "Détail de l'erreur lors de l'ajout du morceau à la playlist :",
        error,
      );

      if (error.message === 'Unauthorized') {
        return res.status(403).json({
          error: 'Vous ne pouvez pas modifier cette playlist.',
        });
      }

      return res
        .status(500)
        .json({ error: "Erreur lors de l'ajout du morceau à la playlist" });
    }
  }

  static async removeTrack(req: Request, res: Response) {
    try {
      const { playlistId, trackId } = req.params;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      await PlaylistService.removeTrackFromPlaylist(
        String(playlistId),
        String(trackId),
        String(userId),
      );

      getIO()
        .to(`playlist:${playlistId}`)
        .emit('track_removed', {
          playlistId: String(playlistId),
          trackId: String(trackId),
        });

      return res.status(200).json({ message: 'Morceau supprimé' });
    } catch (error: any) {
      if (error.message === 'Unauthorized') {
        return res.status(403).json({
          error: 'Vous ne pouvez pas modifier cette playlist.',
        });
      }
  
      return res
        .status(500)
        .json({ error: 'Erreur lors de la suppression du morceau' });
    }
  }

  static async addVoteToTrack(req: Request, res: Response) {
    try {
      const playlistId = req.params.playlistId;
      const itemId = req.params.itemId;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const result = await PlaylistService.addVoteToTrack(
        String(playlistId),
        String(itemId),
        String(userId),
      );

      if (!result?.hasRemoved) {
        getIO().to(`playlist:${playlistId}`).emit('add_vote_to_track', {
          playlistId,
          itemId,
          userId,
        });
      } else {
        getIO().to(`playlist:${playlistId}`).emit('remove_vote_from_track', {
          playlistId,
          itemId,
          userId,
        });
      }

      if (result?.hasReordered) {
        getIO().to(`playlist:${playlistId}`).emit('track_reordered', {
          playlistId,
          items: result.items,
        });
      }

      return res.status(200).json({ success: true, items: result?.items });
    } catch (error: any) {
      console.error(
        "Détail de l'erreur lors de l'ajout du vote au morceau :",
        error,
      );
      if (error.message === 'Unauthorized') {
        return res.status(403).json({
          success: false,
          error: 'Vous ne pouvez pas voter dans cette playlist.',
        });
      }

      if (error.message === 'Playlist item not found') {
        return res.status(404).json({
          success: false,
          error: 'Morceau introuvable dans cette playlist.',
        });
      }
      if (error.code === 'P2002' || error.code === 'P2034') {
        return res.status(409).json({
          success: false,
          error: 'Opération simultanée détectée, veuillez réessayer.',
        });
      }
      return res
        .status(500)
        .json({ success: false, error: 'Erreur lors du vote' });
    }
  }

  static async removeVoteFromTrack(req: Request, res: Response) {
    try {
      const playlistId = req.params.playlistId;
      const itemId = req.params.itemId;
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
          debugUserObj: user,
        });
      }

      const result = await PlaylistService.removeVoteFromTrack(
        String(playlistId),
        String(itemId),
        String(userId),
      );

      getIO()
        .to(`playlist:${playlistId}`)
        .emit('remove_vote_from_track', {
          playlistId: String(playlistId),
          itemId: String(itemId),
          userId: String(userId),
        });

      if (result?.hasReordered) {
        getIO()
          .to(`playlist:${playlistId}`)
          .emit('track_reordered', {
            playlistId: String(playlistId),
            items: result.items,
          });
      }

      return res.status(200).json({ success: true, items: result?.items });
    } catch (error: any) {
      if (error.message === 'Unauthorized') {
        return res.status(403).json({
          success: false,
          error: 'Vous ne pouvez pas voter dans cette playlist.',
        });
      }

      if (error.message === 'Playlist item not found') {
        return res.status(404).json({
          success: false,
          error: 'Morceau introuvable dans cette playlist.',
        });
      }

      return res.status(500).json({
        success: false,
        error: 'Erreur lors de la suppression du vote',
      });
    }
  }

  static async getPlaylistWithtracks(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;

      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          error: 'Utilisateur non identifié dans le token',
        });
      }

      const playlist =
        await PlaylistService.getPlaylistWithtracks(
          String(playlistId),
          String(userId),
        );

      return res.status(200).json(playlist);
    } catch (error: any) {
      if (error.message === 'Playlist not found') {
        return res.status(404).json({
          error: 'Playlist introuvable.',
        });
      }

      if (error.message === 'Unauthorized') {
        return res.status(403).json({
          error: 'Accès interdit.',
        });
      }

      return res.status(500).json({
        error: 'Erreur lors de la récupération',
      });
    }
  }
}
