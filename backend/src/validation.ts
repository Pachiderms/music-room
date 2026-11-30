import { NextFunction, Request, Response } from 'express';
import { Provider } from '@prisma/client';
import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
// bcrypt ne prend en compte que les 72 premiers octets : on borne pour éviter une fausse sécurité.
const password = z.string().min(8).max(72);
const uuid = z.uuid();
const httpUrl = z
  .url()
  .max(2048)
  .refine((u) => /^https?:\/\//i.test(u), 'URL http(s) attendue');

// Identifiant d'un morceau d'après son URL Deezer (https://www.deezer.com/[fr/]track/<id>).
function deezerIdOf(raw: string): string | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || u.hostname !== 'www.deezer.com') return null;
    return /^\/(?:[a-z]{2}\/)?track\/(\d+)$/.exec(u.pathname)?.[1] ?? null;
  } catch {
    return null;
  }
}

export const schemas = {
  register: z.object({
    email,
    password,
    name: z.string().trim().min(1).max(100),
  }),
  login: z.object({ email, password: z.string().min(1).max(200) }),
  forgotPassword: z.object({ email }),
  resetPassword: z.object({ token: z.string().min(1).max(256), password }),
  verifyEmail: z.object({ token: z.string().min(1).max(256) }),
  verifyEmailQuery: z.object({ token: z.string().min(1).max(256) }),
  google: z.object({ idToken: z.string().min(1).max(4096) }),

  playlistCreate: z.object({
    title: z.string().trim().min(1).max(100),
    isPublic: z.boolean().default(false),
  }),
  playlistUpdate: z.object({
    title: z.string().trim().min(1).max(100),
    isPublic: z.boolean(),
  }),
  member: z.object({ email, role: z.enum(['COLLABORATOR', 'VOTER']) }),
  track: z.object({
    title: z.string().trim().min(1).max(300),
    artist: z.string().trim().min(1).max(300),
    album: z.string().trim().max(300).default(''),
    duration: z.number().int().min(0).max(86_400),
    provider: z.enum(Provider),
    providerId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
    url: httpUrl,
    coverImageUrl: httpUrl.optional(),
  }).superRefine((t, ctx) => {
    // L'URL Deezer est dérivée de l'identifiant : sans ce contrôle, un client pourrait
    // enregistrer le même morceau sous plusieurs identifiants (doublons, métadonnées forgées).
    if (t.provider === 'DEEZER' && deezerIdOf(t.url) !== t.providerId) {
      ctx.addIssue({ code: 'custom', path: ['url'], message: "URL incohérente avec l'identifiant Deezer" });
    }
  }),
  search: z.object({ q: z.string().trim().min(1).max(100) }),

  playlistParams: z.object({ playlistId: uuid }),
  itemParams: z.object({ playlistId: uuid, itemId: uuid }),
  trackParams: z.object({ playlistId: uuid, trackId: uuid }),
  memberParams: z.object({ playlistId: uuid, userId: uuid }),
};

type Shape = {
  body?: z.ZodType;
  params?: z.ZodType;
  query?: z.ZodType;
};

// Valide body, params et query ; répond 400 sans jamais renvoyer la valeur reçue.
export function validate(shape: Shape) {
  return (req: Request, res: Response, next: NextFunction) => {
    const issues: { in: string; path: string; message: string }[] = [];

    for (const part of ['body', 'params', 'query'] as const) {
      const schema = shape[part];
      if (!schema) continue;

      const result = schema.safeParse(req[part] ?? {});
      if (result.success) {
        // req.query et req.params sont en lecture seule en Express 5 : seul le body est remplacé.
        if (part === 'body') req.body = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({
            in: part,
            path: issue.path.join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (issues.length > 0) {
      return res.status(400).json({ error: 'Requête invalide.', details: issues });
    }
    next();
  };
}
