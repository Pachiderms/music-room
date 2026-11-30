import { randomUUID } from 'node:crypto';
import { NextFunction, Response } from 'express';
import { AuthRequest } from './authMiddleware';
import { clientFromHeaders, logAction, routeOf } from './logger';

// Journalise chaque requête à la fin de sa réponse : qui (utilisateur, IP), quoi (méthode,
// route), avec quel client (plateforme, appareil, version), résultat et durée. Placé en tout
// premier : les refus (401, 404, 413, 429) sont journalisés eux aussi.
export function requestLogger(req: AuthRequest, res: Response, next: NextFunction) {
  const started = process.hrtime.bigint();
  const requestId = randomUUID();
  res.setHeader('X-Request-Id', requestId);

  res.on('finish', () => {
    const status = res.statusCode;
    const userAgent = req.get('user-agent') ?? '';

    logAction({
      type: 'http',
      level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
      requestId,
      method: req.method,
      route: routeOf(req.originalUrl),
      status,
      durationMs: Math.round(Number(process.hrtime.bigint() - started) / 1e6),
      userId: req.user?.userId ?? null,
      ip: req.ip,
      client: clientFromHeaders((name) => req.get(name)),
      userAgent: userAgent.slice(0, 120),
    });
  });

  next();
}
