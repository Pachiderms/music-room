import { Router } from 'express';
import { PlaylistController } from '../controllers/playlistController';
import { AuthMiddleware } from '../authMiddleware';
import { schemas, validate } from '../validation';

const router = Router();

router.use(AuthMiddleware.auth);

const playlist = validate({ params: schemas.playlistParams });

router.post('/', validate({ body: schemas.playlistCreate }), PlaylistController.create);
router.post(
  '/:playlistId/items',
  validate({ params: schemas.playlistParams, body: schemas.track }),
  PlaylistController.addTrack,
);
router.post(
  '/:playlistId/items/:itemId/vote',
  validate({ params: schemas.itemParams }),
  PlaylistController.addVoteToTrack,
);
router.post(
  '/:playlistId/members',
  validate({ params: schemas.playlistParams, body: schemas.member }),
  PlaylistController.addMember,
);

router.get('/:playlistId', playlist, PlaylistController.getPlaylistWithtracks);
router.get('/:playlistId/members', playlist, PlaylistController.getMembers);

router.delete(
  '/:playlistId/items/:itemId/vote',
  validate({ params: schemas.itemParams }),
  PlaylistController.removeVoteFromTrack,
);
router.delete(
  '/:playlistId/members/:userId',
  validate({ params: schemas.memberParams }),
  PlaylistController.removeMember,
);

router.delete(
  '/:playlistId/tracks/:trackId',
  validate({ params: schemas.trackParams }),
  PlaylistController.removeTrack,
);
router.delete('/:playlistId', playlist, PlaylistController.delete);

router.put(
  '/:playlistId',
  validate({ params: schemas.playlistParams, body: schemas.playlistUpdate }),
  PlaylistController.update,
);

export default router;
