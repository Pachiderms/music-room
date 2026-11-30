import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import prisma from './prisma';

export interface AuthRequest extends Request {
  user?: { userId: string };
}

export interface TokenPayload {
  userId: string;
  tokenVersion: number;
}

// Vérifie la signature et l'expiration, puis que la session n'a pas été révoquée.
// Réutilisé par l'API REST et par Socket.IO.
export async function verifyToken(
  token: string,
  secret: string | undefined,
): Promise<TokenPayload> {
  if (!secret) throw new Error('invalid');

  const decoded = jwt.verify(token, secret, { algorithms: ['HS256'] });
  if (typeof decoded === 'string' || typeof decoded.userId !== 'string') {
    throw new Error('invalid');
  }

  // Les jetons émis avant l'introduction de la révocation n'ont pas de version : 0.
  const tokenVersion = typeof decoded.v === 'number' ? decoded.v : 0;

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
    select: { tokenVersion: true },
  });
  if (!user || user.tokenVersion !== tokenVersion) {
    throw new Error('revoked');
  }

  return { userId: decoded.userId, tokenVersion };
}

export class AuthMiddleware {
  static async auth(req: AuthRequest, res: Response, next: NextFunction) {
    const auth = req.headers.authorization;
    if (!auth) {
      return res.status(401).json({ error: 'No token provided' });
    }

    if (!auth.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Invalid token format' });
    }

    const token = auth.slice('Bearer '.length);

    try {
      const { userId } = await verifyToken(token, process.env.JWT_SECRET);
      req.user = { userId };
      next();
    } catch (err: any) {
      if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Token expired' });
      }
      if (err.name === 'JsonWebTokenError' || err.name === 'NotBeforeError' ||
          err.message === 'invalid' || err.message === 'revoked') {
        return res.status(401).json({ error: 'Invalid token' });
      }
      console.error("Erreur d'authentification :", err);
      return res.status(500).json({ error: 'Erreur interne.' });
    }
  }
}
