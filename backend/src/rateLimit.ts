import { createHash } from 'node:crypto';
import { NextFunction, Request, RequestHandler, Response } from 'express';
import prisma from './prisma';

interface Options {
  // Nom de la règle (séparé par règle, fait partie de la clé).
  name: string;
  windowMs: number;
  max: number;
  // Valeur additionnelle à limiter avec l'adresse IP (ex : l'e-mail). Jamais stockée en clair.
  by?: (req: Request) => string | undefined;
}

const hash = (value: string) =>
  createHash('sha256').update(value).digest('hex').slice(0, 32);

// Limitation de débit à fenêtre fixe, comptée en base : l'état est partagé par toutes
// les instances du backend, et l'incrément est atomique (une seule requête SQL).
export function rateLimit({ name, windowMs, max, by }: Options): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const extra = by?.(req);
      const key = `${name}:${hash(`${req.ip ?? 'inconnu'}|${extra ?? ''}`)}`;
      const resetAt = new Date(Date.now() + windowMs);

      const rows = await prisma.$queryRaw<{ count: number; resetAt: Date }[]>`
        INSERT INTO "RateLimit" ("key", "count", "resetAt")
        VALUES (${key}, 1, ${resetAt})
        ON CONFLICT ("key") DO UPDATE SET
          "count" = CASE WHEN "RateLimit"."resetAt" <= (NOW() AT TIME ZONE 'UTC')
                         THEN 1 ELSE "RateLimit"."count" + 1 END,
          "resetAt" = CASE WHEN "RateLimit"."resetAt" <= (NOW() AT TIME ZONE 'UTC')
                           THEN ${resetAt} ELSE "RateLimit"."resetAt" END
        RETURNING "count", "resetAt"`;

      const { count, resetAt: until } = rows[0];

      res.setHeader('RateLimit-Limit', String(max));
      res.setHeader('RateLimit-Remaining', String(Math.max(0, max - count)));

      if (count > max) {
        const retry = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 1000));
        res.setHeader('Retry-After', String(retry));
        return res
          .status(429)
          .json({ error: 'Trop de requêtes. Réessayez plus tard.' });
      }

      // Nettoyage occasionnel des compteurs expirés (sans état local : n'importe quelle instance).
      if (Math.random() < 0.01) {
        prisma.rateLimit
          .deleteMany({ where: { resetAt: { lt: new Date() } } })
          .catch(() => undefined);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const emailOf = (req: Request) =>
  typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : undefined;

export const limits = {
  global: rateLimit({ name: 'global', windowMs: MIN, max: 300 }),
  // Force brute : par adresse e-mail ciblée depuis une IP, puis par IP seule.
  loginAccount: rateLimit({ name: 'login-account', windowMs: 15 * MIN, max: 5, by: emailOf }),
  loginIp: rateLimit({ name: 'login-ip', windowMs: 15 * MIN, max: 30 }),
  register: rateLimit({ name: 'register', windowMs: HOUR, max: 10 }),
  forgotAccount: rateLimit({ name: 'forgot-account', windowMs: HOUR, max: 3, by: emailOf }),
  forgotIp: rateLimit({ name: 'forgot-ip', windowMs: HOUR, max: 20 }),
  token: rateLimit({ name: 'token', windowMs: HOUR, max: 20 }),
  google: rateLimit({ name: 'google', windowMs: 15 * MIN, max: 20 }),
  search: rateLimit({ name: 'search', windowMs: MIN, max: 30 }),
};
