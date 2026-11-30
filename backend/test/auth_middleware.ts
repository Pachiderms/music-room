import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import type { Response } from 'express';

import { AuthMiddleware, AuthRequest } from '../src/authMiddleware';

// Appelle le middleware avec un faux en-tête et retourne ce qu'il a répondu.
function run(authorization?: string) {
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

  AuthMiddleware.auth(req, res, () => {
    result.nextCalled = true;
  });
  return { req, ...result };
}

describe('AuthMiddleware (JWT REST)', () => {
  const secret = process.env.JWT_SECRET!;
  const otherSecret = `${secret}-autre`;
  let previous: string | undefined;

  before(() => {
    previous = process.env.JWT_SECRET;
    assert.ok(secret, 'JWT_SECRET doit être défini pour les tests');
  });

  after(() => {
    process.env.JWT_SECRET = previous;
  });

  it('refuse une requête sans en-tête Authorization', () => {
    const r = run(undefined);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un en-tête qui n\'est pas "Bearer"', () => {
    const token = jwt.sign({ userId: 'u1' }, secret);
    const r = run(`Basic ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('accepte un token valide et expose userId', () => {
    const token = jwt.sign({ userId: 'u1' }, secret, { expiresIn: '1h' });
    const r = run(`Bearer ${token}`);
    assert.equal(r.nextCalled, true);
    assert.equal(r.req.user.userId, 'u1');
  });

  it('refuse un token signé avec un autre secret', () => {
    const forged = jwt.sign({ userId: 'u1' }, otherSecret);
    const r = run(`Bearer ${forged}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token "alg: none" (signature absente)', () => {
    const header = Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url');
    const payload = Buffer.from('{"userId":"u1"}').toString('base64url');
    const r = run(`Bearer ${header}.${payload}.`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token dont la charge a été modifiée', () => {
    const token = jwt.sign({ userId: 'u1' }, secret);
    const [h, , s] = token.split('.');
    const payload = Buffer.from('{"userId":"admin"}').toString('base64url');
    const r = run(`Bearer ${h}.${payload}.${s}`);
    assert.equal(r.status, 401);
    assert.equal(r.nextCalled, false);
  });

  it('refuse un token expiré avec le message "Token expired"', () => {
    const token = jwt.sign({ userId: 'u1' }, secret, { expiresIn: -10 });
    const r = run(`Bearer ${token}`);
    assert.equal(r.status, 401);
    assert.equal(r.body.message, 'Token expired');
    assert.equal(r.nextCalled, false);
  });

  it('refuse tout token si JWT_SECRET est absent', () => {
    const token = jwt.sign({ userId: 'u1' }, secret);
    delete process.env.JWT_SECRET;
    try {
      const r = run(`Bearer ${token}`);
      assert.equal(r.status, 401);
      assert.equal(r.nextCalled, false);
    } finally {
      process.env.JWT_SECRET = previous;
    }
  });
});
