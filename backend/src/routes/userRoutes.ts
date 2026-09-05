import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { AuthMiddleware } from '../authMiddleware';

const router = Router();

router.get('/playlists', AuthMiddleware.auth, UserController.getUserPlaylists);

router.post('/playlists', AuthMiddleware.auth, UserController.createPlaylist);

router.patch(
  '/playlists/:playlistId/visibility',
  AuthMiddleware.auth,
  UserController.togglePlaylistVisibility,
);

export default router;
