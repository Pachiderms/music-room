import { Router } from 'express';
import { UserController } from '../controllers/userController';

const router = Router();

router.post('/register', UserController.register);
router.post('/login', UserController.login);
router.post("/verify-email", UserController.verifyEmail);
router.post("/forgot-password", UserController.forgotPassword);
router.post("/reset-password", UserController.resetPassword);
router.post("/google", UserController.googleLogin);

router.get("/verify-email", UserController.verifyEmailFromLink);

export default router;
