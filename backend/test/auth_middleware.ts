import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import type { Response } from 'express';

import prisma from '../src/prisma';
import { AuthMiddleware, AuthRequest } from '../src/authMiddleware';

// Appelle le middleware avec un faux en-tête et retourne ce qu'il a répondu.
async function run(authorization?: string) {
  const req = { headers: { authorization } } as AuthRequest;
  const result: { status?: number; body?: any; nextCalled: boolean } = {
    nextCalled: false,
  };
  const res = {
    status(code: number) {
      result.status = code;
      return this;
    },
    json(body: unknown) {
      result.body = body;
      return this;
    },
  } as unknown as Response;

  await AuthMiddleware.auth(req, res, () => {
    result.nextCalled = true;
  });
  return { req, ...result };
}

describe('AuthMiddleware (JWT REST)', () => {
  const secret = process.env.JWT_SECRET!;
  const otherSecret = `${secret}-autre`;
  let previous: string | undefined;

  let userId: string;
  const sign = (extra: object = {}, key = secret, opts: jwt.SignOptions = {}) =>
    jwt.sign({ userId, v: 0, ...extra }, key, { expiresIn: '1h', ...opts });

  before(async () => {
    previous = process.env.JWT_SECRET;
    assert.ok(secret, 'JWT_SECRET doit être défini pour les tests');
    await prisma.user.deleteMany({ where: { email: 'mw@test.com' } });
    userId = (await prisma.user.create({ data: { email: 'mw@test.com', name: 'MW' } })).id;
  });

  after(async () => {
    process.env.JWT_SECRET = previous;
    await prisma.user.deleteMany({ where: { email: 'mw@test.com' } });
  });

  it('refuse une requête sans en-tête Authorization', async () => {
    const r = await run(undefined);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un en-tête qui n\'est pas "Bearer"', async () => {
    const token = sign();
    const r = await run(`Basic ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('accepte un token valide et expose userId', async () => {
    const token = sign();
    const r = await run(`Bearer ${token}`);
    assert.equal(r.nextCalled, true);
    assert.equal(r.req.user?.userId, userId);
  });

  it('refuse un token signé avec un autre secret', async () => {
    const forged = sign({}, otherSecret);
    const r = await run(`Bearer ${forged}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token "alg: none" (signature absente)', async () => {
    const header = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url');
    const payload = Buffer.from('{"userId":"u1"}').toString('base64url');
    const r = await run(`Bearer ${header}.${payload}.`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token dont la charge a été modifiée', async () => {
    const token = sign();
    const [h, , s] = token.split('.');
    const payload = Buffer.from('{"userId":"admin"}').toString('base64url');
    const r = await run(`Bearer ${h}.${payload}.${s}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token expiré avec le message "Token expired"', async () => {
    const token = sign({}, secret, { expiresIn: -10 });
    const r = await run(`Bearer ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.body.error, 'Token expired');
    assert.equal(r.nextCalled, false);
  });

  it('refuse tout token si JWT_SECRET est absent', async () => {
    const token = sign();
    delete process.env.JWT_SECRET;
    try {
      const r = await run(`Bearer ${token}`);
      assert.equal(r.status, 401);
      assert.equal(r.nextCalled, false);
    } finally {
      process.env.JWT_SECRET = previous;
    }
  });

  it('refuse un token HS512 (algorithme non autorisé)', async () => {
    const token = sign({}, secret, { algorithm: 'HS512' });
    const r = await run(`Bearer ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token dont l\'utilisateur n\'existe plus', async () => {
    const token = sign({ userId: '00000000-0000-4000-8000-000000000000' });
    const r = await run(`Bearer ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token sans userId', async () => {
    const token = jwt.sign({ v: 0 }, secret);
    const r = await run(`Bearer ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token dont la version est révoquée', async () => {
    const token = sign();
    await prisma.user.update({ where: { id: userId }, data: { tokenVersion: { increment: 1 } } });
    try {
      const r = await run(`Bearer ${token}`);
      assert.equal(r.status, 401);
      assert.equal(r.nextCalled, false);
      // Un jeton portant la nouvelle version est accepté.
      const fresh = sign({ v: 1 });
      assert.equal((await run(`Bearer ${fresh}`)).nextCalled, true);
    } finally {
      await prisma.user.update({ where: { id: userId }, data: { tokenVersion: 0 } });
    }
  });
});
