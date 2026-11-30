import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { AuthMiddleware } from '../authMiddleware';
import { schemas, validate } from '../validation';

const router = Router();

router.get('/playlists', AuthMiddleware.auth, UserController.getUserPlaylists);

router.post(
  '/playlists',
  AuthMiddleware.auth,
  validate({ body: schemas.playlistCreate }),
  UserController.createPlaylist,
);

router.patch(
  '/playlists/:playlistId/visibility',
  AuthMiddleware.auth,
  validate({ params: schemas.playlistParams }),
  UserController.togglePlaylistVisibility,
);

export default router;
