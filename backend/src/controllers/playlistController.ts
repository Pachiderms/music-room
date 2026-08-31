import { Request, Response } from 'express';
import { PlaylistService } from '../services/playlistService';
import { TrackService } from '../services/trackService';

export class PlaylistController {
  static async create(req: Request, res: Response) {
    try {
      const { title, isPublic } = req.body;
      const userId = (req as any).user.id; // Issu du middleware d'authentification

      const playlist = await PlaylistService.createPlaylist(
        title,
        isPublic,
        userId,
      );
      return res.status(201).json(playlist);
    } catch (error) {
      return res.status(500).json({ error: 'Erreur lors de la création' });
    }
  }

  static async addTrack(req: Request, res: Response) {
    try {
      const { playlistId } = req.params;
      const trackData = req.body;
      const userId = (req as any).user.id;

      const track = await TrackService.findOrCreateTrack(trackData);

      const item = await PlaylistService.addTrackToPlaylist(
        playlistId.toString(),
        track.id,
        userId,
      );

      return res.status(201).json(item);
    } catch (error) {
      return res
        .status(500)
        .json({ error: "Erreur lors de l'ajout du morceau" });
    }
  }
}
