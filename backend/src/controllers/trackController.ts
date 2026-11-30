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
      const results = await TrackService.searchExternal(String(req.query.q));
      return res.json(results);
    } catch (error) {
      console.error('Erreur recherche Deezer :', error);
      return res
        .status(500)
        .json({ error: 'Erreur lors de la recherche de pistes.' });
    }
  }
}
