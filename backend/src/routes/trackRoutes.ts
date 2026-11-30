import { Router } from 'express';
import { TrackController } from '../controllers/trackController';
import { AuthMiddleware } from '../authMiddleware';
import { limits } from '../rateLimit';
import { schemas, validate } from '../validation';

const router = Router();

router.get(
  '/search',
  AuthMiddleware.auth,
  limits.search,
  validate({ query: schemas.search }),
  TrackController.search,
);

export default router;
