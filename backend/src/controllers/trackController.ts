import { Request, Response } from 'express';
import { TrackService } from '../services/trackService';

export class TrackController {
  static async findOrCreate(req: Request, res: Response) {
    try {
      const trackData = req.body;
      const track = await TrackService.findOrCreateTrack(trackData);
      return res.status(200).json(track);
    } catch (error) {
      return res.status(500).json({
        error: 'Erreur lors de la recherche ou de la création du morceau',
      });
    }
  }

  static async search(req: Request, res: Response) {
    try {
      const query = req.query.q as string;
      if (!query) {
        return res
          .status(400)
          .json({ error: 'Le paramètre de recherche "q" est requis.' });
      }

      const results = await TrackService.searchExternal(query);
      return res.json(results);
    } catch (error) {
      console.error('Erreur recherche Deezer :', error);
      return res
        .status(500)
        .json({ error: 'Erreur lors de la recherche de pistes.' });
    }
  }
}
