import { Router } from 'express';
import { PlaylistController } from '../controllers/playlistController';
import { AuthMiddleware } from '../authMiddleware';

const router = Router();

// Toutes les routes nécessitent d'être authentifié
router.use(AuthMiddleware.auth);

router.post('/', PlaylistController.create);
router.post('/:playlistId/tracks', PlaylistController.addTrack);

export default router;
