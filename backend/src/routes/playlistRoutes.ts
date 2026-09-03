import { Router } from 'express';
import { PlaylistController } from '../controllers/playlistController';
import { AuthMiddleware } from '../authMiddleware';

const router = Router();

router.use(AuthMiddleware.auth);

router.post('/', PlaylistController.create);
router.post('/:playlistId/items', PlaylistController.addTrack);
router.post(
  '/:playlistId/items/:itemId/vote',
  PlaylistController.addVoteToTrack,
);

router.get('/:playlistId', PlaylistController.getPlaylistWithtracks);

router.delete(
  '/:playlistId/items/:itemId/vote',
  PlaylistController.removeVoteFromTrack,
);

router.delete('/:playlistId/tracks/:trackId', PlaylistController.removeTrack);
router.delete('/:playlistId', PlaylistController.delete);

router.put('/:playlistId', PlaylistController.update);

export default router;
