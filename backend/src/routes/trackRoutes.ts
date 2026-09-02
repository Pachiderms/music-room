import { Router } from 'express';
import { TrackController } from '../controllers/trackController';
import { AuthMiddleware } from '../authMiddleware';

const router = Router();

router.get('/search', AuthMiddleware.auth, TrackController.search);

export default router;
