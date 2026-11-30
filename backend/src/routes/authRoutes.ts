import { Router } from 'express';
import { UserController } from '../controllers/userController';
import { AuthMiddleware } from '../authMiddleware';
import { limits } from '../rateLimit';
import { schemas, validate } from '../validation';

const router = Router();

router.post(
  '/register',
  limits.register,
  validate({ body: schemas.register }),
  UserController.register,
);
// Validation avant limitation : la limite par compte lit l'e-mail normalisé du corps.
router.post(
  '/login',
  limits.loginIp,
  validate({ body: schemas.login }),
  limits.loginAccount,
  UserController.login,
);
router.post('/logout', AuthMiddleware.auth, UserController.logout);
router.post(
  '/verify-email',
  limits.token,
  validate({ body: schemas.verifyEmail }),
  UserController.verifyEmail,
);
router.get(
  '/verify-email',
  limits.token,
  validate({ query: schemas.verifyEmailQuery }),
  UserController.verifyEmailFromLink,
);
router.post(
  '/forgot-password',
  limits.forgotIp,
  validate({ body: schemas.forgotPassword }),
  limits.forgotAccount,
  UserController.forgotPassword,
);
router.post(
  '/reset-password',
  limits.token,
  validate({ body: schemas.resetPassword }),
  UserController.resetPassword,
);
router.post(
  '/google',
  limits.google,
  validate({ body: schemas.google }),
  UserController.googleLogin,
);

export default router;
