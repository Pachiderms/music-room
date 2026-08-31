import { Router } from 'express';
import { TrackController } from '../controllers/trackController';
import { AuthMiddleware } from '../authMiddleware';

const router = Router();

// Route protégée par token JWT
router.get('/search', AuthMiddleware.auth, TrackController.search);

export default router;
