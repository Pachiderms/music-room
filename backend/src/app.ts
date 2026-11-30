import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';

import { isOriginAllowed, trustProxy } from './config';
import { limits } from './rateLimit';
import { requestLogger } from './requestLogger';
import authRoutes from './routes/authRoutes';
import trackRoutes from './routes/trackRoutes';
import playlistRoutes from './routes/playlistRoutes';
import userRoutes from './routes/userRoutes';

export function createApp() {
  const app = express();

  // Nombre de proxys de confiance : conditionne req.ip, donc la limitation de débit.
  app.set('trust proxy', trustProxy());

  // En premier : journalise aussi les requêtes refusées (limite de débit, CORS, 404...).
  app.use(requestLogger);

  app.use(helmet());
  app.use(
    cors({
      // Liste blanche (CORS_ORIGINS). Pas de cookies : l'authentification passe par l'en-tête Bearer.
      origin: (origin, cb) => cb(null, isOriginAllowed(origin)),
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', limits.global);
  app.use('/api/auth', authRoutes);
  app.use('/api/tracks', trackRoutes);
  app.use('/api/playlists', playlistRoutes);
  app.use('/api/users', userRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'Route introuvable.' });
  });

  // Gestionnaire d'erreurs final : jamais de trace ni de message interne côté client.
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Corps de requête trop volumineux.' });
    }
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'JSON invalide.' });
    }
    console.error('Erreur non gérée :', err);
    return res.status(500).json({ error: 'Erreur interne.' });
  });

  return app;
}
