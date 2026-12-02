import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer, Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import jwt from 'jsonwebtoken';

import prisma from '../src/prisma';
import { apiRouters, createApp } from '../src/app';
import { openApiDocument } from '../src/openapi';

const doc = openApiDocument();
const UUID0 = '00000000-0000-4000-8000-000000000000';

const documented = Object.entries<any>(doc.paths).flatMap(([path, methods]) =>
  Object.entries<any>(methods).map(([method, op]) => ({ key: `${method} ${path}`, method, path, op })),
);

// Routes réellement déclarées dans les routeurs Express.
const declared = apiRouters.flatMap(([prefix, router]) =>
  (router as any).stack
    .filter((layer: any) => layer.route)
    .flatMap((layer: any) => {
      const path = (prefix + layer.route.path).replace(/\/$/, '').replace(/:(\w+)/g, '{$1}');
      return Object.keys(layer.route.methods).map((m) => `${m} ${path}`);
    }),
);

const resolve = (schema: any): any =>
  schema.$ref ? doc.components.schemas[schema.$ref.split('/').pop()] : schema;

// Vérifie qu'une réponse respecte le schéma annoncé, sans champ non documenté.
function check(value: any, raw: any, where: string): void {
  let schema = resolve(raw);
  if (schema.allOf) {
    const parts = schema.allOf.map(resolve);
    schema = {
      type: 'object',
      properties: Object.assign({}, ...parts.map((p: any) => p.properties)),
      required: parts.flatMap((p: any) => p.required),
    };
  }
  const types: string[] = [schema.type].flat();
  const actual = value === null ? 'null' : Array.isArray(value) ? 'array'
    : Number.isInteger(value) ? 'integer' : typeof value;
  assert.ok(types.includes(actual), `${where} : ${actual} au lieu de ${types.join('|')}`);
  if (actual === 'array') value.forEach((v: any, i: number) => check(v, schema.items, `${where}[${i}]`));
  if (actual === 'object') {
    for (const key of schema.required) assert.ok(key in value, `${where}.${key} manquant`);
    for (const [key, v] of Object.entries(value)) {
      assert.ok(schema.properties[key], `${where}.${key} non documenté`);
      check(v, schema.properties[key], `${where}.${key}`);
    }
  }
}

describe('Documentation de l’API', () => {
  let server: Server;
  let url: string;

  before(async () => {
    await prisma.rateLimit.deleteMany();
    server = createServer(createApp());
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  after(async () => {
    server.close();
    await prisma.$disconnect();
  });

  it('décrit exactement les routes déclarées', () => {
    assert.deepEqual(documented.map((d) => d.key).sort(), [...declared].sort());
  });

  it('déclare comme protégées exactement les routes qui exigent un jeton', async () => {
    for (const { key, method, path, op } of documented) {
      const res = await fetch(url + path.replace(/\{\w+\}/g, UUID0), {
        method: method.toUpperCase(),
        headers: { 'Content-Type': 'application/json' },
        body: ['post', 'put', 'patch'].includes(method) ? '{}' : undefined,
      });
      const body = await res.text();
      const needsToken = res.status === 401 && body.includes('No token provided');
      assert.equal(op.security.length > 0, needsToken, `${key} : ${res.status}`);
      assert.ok(op.responses[res.status], `${key} : code ${res.status} non documenté`);
    }
  });

  it('reprend les contraintes de validation des entrées', () => {
    const body = (path: string) => doc.paths[path].post.requestBody.content['application/json'].schema;
    const register = body('/api/auth/register');
    assert.equal(register.properties.password.minLength, 8);
    assert.equal(register.properties.password.maxLength, 72);
    assert.deepEqual([...register.required].sort(), ['email', 'name', 'password']);
    assert.deepEqual(body('/api/playlists').required, ['title']);
    assert.deepEqual(body('/api/playlists/{playlistId}/members').properties.role.enum, ['COLLABORATOR', 'VOTER']);
  });

  it('annonce des réponses conformes à celles du serveur', async () => {
    const stamp = Date.now();
    const [owner, guest] = await Promise.all(
      ['owner', 'guest'].map((name) =>
        prisma.user.create({ data: { email: `${name}-${stamp}@openapi.test`, name, emailVerified: true } }),
      ),
    );
    const token = jwt.sign({ userId: owner.id, v: 0 }, process.env.JWT_SECRET!, { expiresIn: '1h' });

    async function call(method: string, template: string, params: Record<string, string> = {}, body?: unknown) {
      const path = template.replace(/\{(\w+)\}/g, (_, k) => params[k]);
      const res = await fetch(url + path, {
        method: method.toUpperCase(),
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const json: any = await res.json();
      const response = doc.paths[template][method].responses[res.status];
      assert.ok(response, `${method} ${template} : code ${res.status} non documenté`);
      check(json, response.content['application/json'].schema, `${method} ${template}`);
      return { status: res.status, json };
    }

    const created = await call('post', '/api/playlists', {}, { title: `doc-${stamp}`, isPublic: true });
    assert.equal(created.status, 201);
    const playlistId = created.json.id;

    const track = {
      title: 'Titre', artist: 'Artiste', duration: 60, provider: 'DEEZER',
      providerId: String(stamp), url: `https://www.deezer.com/track/${stamp}`,
    };
    const item = await call('post', '/api/playlists/{playlistId}/items', { playlistId }, track);
    assert.equal(item.status, 201);
    const itemParams = { playlistId, itemId: item.json.id };

    await call('post', '/api/playlists/{playlistId}/items', { playlistId }, track); // 409
    await call('post', '/api/playlists/{playlistId}/items/{itemId}/vote', itemParams);
    await call('get', '/api/playlists/{playlistId}', { playlistId });
    await call('delete', '/api/playlists/{playlistId}/items/{itemId}/vote', itemParams);
    await call('delete', '/api/playlists/{playlistId}/items/{itemId}/vote', itemParams); // 404
    await call('post', '/api/playlists/{playlistId}/members', { playlistId }, { email: guest.email, role: 'VOTER' });
    await call('get', '/api/playlists/{playlistId}/members', { playlistId });
    await call('delete', '/api/playlists/{playlistId}/members/{userId}', { playlistId, userId: guest.id });
    await call('get', '/api/users/playlists');
    await call('post', '/api/users/playlists', {}, { title: `doc-${stamp}` }); // titre déjà pris
    await call('patch', '/api/users/playlists/{playlistId}/visibility', { playlistId });
    await call('put', '/api/playlists/{playlistId}', { playlistId }, { title: `doc2-${stamp}`, isPublic: false });
    await call('delete', '/api/playlists/{playlistId}/tracks/{trackId}', { playlistId, trackId: item.json.trackId });
    await call('delete', '/api/playlists/{playlistId}', { playlistId });
    await call('get', '/api/playlists/{playlistId}', { playlistId }); // 404
    await call('post', '/api/auth/logout');
  });

  it('sert la page sans script en ligne ni ressource externe', async () => {
    const page = await fetch(`${url}/api/docs`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.doesNotMatch(html, /https?:\/\//);
    assert.doesNotMatch(html, /<script>/);
    const csp = page.headers.get('content-security-policy')!;
    assert.match(csp, /script-src 'self'(;|$)/);
    assert.doesNotMatch(csp, /upgrade-insecure-requests/);

    for (const file of ['swagger-ui.css', 'swagger-ui-bundle.js', 'init.js']) {
      const res = await fetch(`${url}/api/docs/${file}`);
      assert.equal(res.status, 200, file);
      await res.arrayBuffer();
    }
    const other = await fetch(`${url}/api/docs/package.json`);
    assert.equal(other.status, 404);

    const spec = await fetch(`${url}/api/openapi.json`);
    assert.equal((await spec.json() as any).openapi, '3.1.0');
  });
});
