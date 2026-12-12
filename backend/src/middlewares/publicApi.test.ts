import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { AppError } from '../utils/appError.js';
import { generateKey, hashApiKey } from '../services/apiKey.keys.js';
import { apiLimiter } from './rateLimit.middlewares.js';
import { createPublicGate, requestId, PUBLIC_PATHS, publicBody, publicErrorHandler, type GateStore } from './publicApi.middlewares.js';

type Row = Parameters<GateStore['record']>[0];
type Body = { type: string; error: { type: string; message: string }; request_id: string };

async function setup(o: { limit?: number; used?: number; lookupMs?: number } = {}) {
  const records: Row[] = [];
  const keys = new Map<string, { id: string; userId: string; status: string; expiresAt: Date | null }>();
  const addKey = (userId: string, over: { status?: string; expiresAt?: Date } = {}) => {
    const { key } = generateKey();
    keys.set(hashApiKey(key), { id: `k${keys.size}`, userId, status: over.status ?? 'active', expiresAt: over.expiresAt ?? null });
    return key;
  };
  const store: GateStore = {
    findKey: async (hash) => {
      if (o.lookupMs) await new Promise((r) => setTimeout(r, o.lookupMs));
      return keys.get(hash) ?? null;
    },
    quota: async () => ({ limit: o.limit ?? 10, used: o.used ?? 0 }),
    record: async (row) => void records.push(row),
  };
  let release = () => {};
  const app = express();
  app.use(PUBLIC_PATHS, publicBody);
  app.use(express.json());
  const router = express.Router();
  router.post('/x', (req, res) => void res.json({ size: JSON.stringify(req.body).length }));
  router.post('/refused', (_req, res) => { res.locals.blocked = true; res.json({}); });
  router.post('/missing', () => { throw new AppError(404, 'nope'); });
  router.post('/slow', (_req, res) => { release = () => void res.end(); });
  app.use('/api/v1/shield', createPublicGate(store, { perMinute: 3 }), router);
  app.use(PUBLIC_PATHS, publicErrorHandler);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}/api/v1/shield`;
  const hit = (path: string, headers: Record<string, string> = {}, body = '{}', signal?: AbortSignal) =>
    fetch(base + path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body, ...(signal && { signal }) });
  const settle = () => new Promise((r) => setTimeout(r, 50));
  return { hit, addKey, records, settle, release: () => release(), close: () => { server.closeAllConnections(); server.close(); } };
}

const type = async (r: Response) => ((await r.json()) as Body).error.type;

test('rejects bad keys without counting', async () => {
  const s = await setup();
  try {
    const bad: Record<string, string>[] = [{}, { 'x-api-key': 'sk-bh-nope' }, { 'x-api-key': s.addKey('a', { status: 'disabled' }) }, { 'x-api-key': s.addKey('a', { expiresAt: new Date(0) }) }];
    for (const h of bad) {
      const r = await s.hit('/x', h);
      assert.equal(r.status, 401);
      const body = (await r.json()) as Body;
      assert.equal(body.type, 'error');
      assert.equal(body.error.type, 'authentication_error');
      assert.equal(body.request_id, r.headers.get('request-id'));
    }
    await s.settle();
    assert.equal(s.records.length, 0);
  } finally { s.close(); }
});

test('a Bearer key is told to use x-api-key', async () => {
  const s = await setup();
  try {
    const r = await s.hit('/x', { authorization: `Bearer ${s.addKey('a')}` });
    assert.equal(r.status, 401);
    assert.match(((await r.json()) as Body).error.message, /x-api-key/);
  } finally { s.close(); }
});

test('a plan without API access is refused', async () => {
  const s = await setup({ limit: 0 });
  try {
    const r = await s.hit('/x', { 'x-api-key': s.addKey('a') });
    assert.equal(r.status, 403);
    assert.equal(await type(r), 'permission_error');
  } finally { s.close(); }
});

test('a used up quota is refused and not counted', async () => {
  const s = await setup({ limit: 5, used: 5 });
  try {
    const r = await s.hit('/x', { 'x-api-key': s.addKey('a') });
    assert.equal(r.status, 402);
    assert.equal(await type(r), 'billing_error');
    await s.settle();
    assert.equal(s.records.length, 0);
  } finally { s.close(); }
});

test('the rate limit is per account, not per key', async () => {
  const s = await setup();
  try {
    const one = s.addKey('a');
    for (let i = 0; i < 3; i++) assert.equal((await s.hit('/x', { 'x-api-key': one })).status, 200);
    const over = await s.hit('/x', { 'x-api-key': s.addKey('a') });
    assert.equal(over.status, 429);
    assert.ok(Number(over.headers.get('retry-after')) > 0);
    assert.equal(over.headers.get('bithawk-ratelimit-requests-remaining'), '0');
    assert.equal(await type(over), 'rate_limit_error');
    assert.equal((await s.hit('/x', { 'x-api-key': s.addKey('b') })).status, 200);
    await s.settle();
    assert.equal(s.records.length, 4);
  } finally { s.close(); }
});

test('an accepted request carries its headers and is recorded without the query string', async () => {
  const s = await setup();
  try {
    const r = await s.hit('/x?secret=1', { 'x-api-key': s.addKey('a') });
    assert.equal(r.status, 200);
    const id = r.headers.get('request-id') ?? '';
    assert.match(id, /^req_[0-9a-f]{32}$/);
    assert.equal(r.headers.get('bithawk-ratelimit-requests-limit'), '3');
    assert.equal(r.headers.get('bithawk-ratelimit-requests-remaining'), '2');
    assert.ok(!Number.isNaN(Date.parse(r.headers.get('bithawk-ratelimit-requests-reset') ?? '')));
    await s.settle();
    assert.deepEqual(s.records, [{ id, userId: 'a', apiKeyId: 'k0', endpoint: 'POST /api/v1/shield/x', status: 200, blocked: false }]);
  } finally { s.close(); }
});

test('handler errors use the public shape and are counted', async () => {
  const s = await setup();
  try {
    const r = await s.hit('/missing', { 'x-api-key': s.addKey('a') });
    assert.equal(r.status, 404);
    assert.equal(await type(r), 'not_found_error');
    await s.settle();
    assert.equal(s.records[0]?.status, 404);
  } finally { s.close(); }
});

test('large Vietnamese text is accepted, oversized and broken bodies are refused', async () => {
  const s = await setup();
  try {
    const h = { 'x-api-key': s.addKey('a') };
    assert.equal((await s.hit('/x', h, JSON.stringify({ text: 'ệ'.repeat(200_000) }))).status, 200);
    const big = await s.hit('/x', h, JSON.stringify({ text: 'a'.repeat(1_100_000) }));
    assert.equal(big.status, 413);
    assert.equal(await type(big), 'request_too_large');
    const broken = await s.hit('/x', h, '{');
    assert.equal(broken.status, 400);
    assert.equal(await type(broken), 'invalid_request_error');
  } finally { s.close(); }
});

test('a request the client abandons is still counted', async () => {
  const s = await setup();
  try {
    const stop = new AbortController();
    const pending = s.hit('/slow', { 'x-api-key': s.addKey('a') }, '{}', stop.signal).catch(() => 'aborted');
    await s.settle();
    stop.abort();
    assert.equal(await pending, 'aborted');
    await s.settle();
    assert.equal(s.records.length, 1);
    s.release();
  } finally { s.close(); }
});

test('the per-IP floor also answers public requests in the public shape', async () => {
  const app = express();
  app.use(requestId, apiLimiter, (_req, res) => void res.json({}));
  const server = app.listen(0);
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  try {
    for (let i = 0; i < 300; i++) await (await fetch(url)).arrayBuffer();
    const over = await fetch(url);
    assert.equal(over.status, 429);
    assert.equal(await type(over), 'rate_limit_error');
  } finally { server.close(); }
});

test('a client that hangs up during the key lookup is still counted', async () => {
  const s = await setup({ lookupMs: 100 });
  try {
    const stop = new AbortController();
    const pending = s.hit('/x', { 'x-api-key': s.addKey('a') }, '{}', stop.signal).catch(() => 'aborted');
    await new Promise((r) => setTimeout(r, 30));
    stop.abort();
    assert.equal(await pending, 'aborted');
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(s.records.length, 1);
  } finally { s.close(); }
});

test('a handler that refused something is recorded as blocked', async () => {
  const s = await setup();
  try {
    await s.hit('/refused', { 'x-api-key': s.addKey('a') });
    await s.settle();
    assert.equal(s.records[0]?.blocked, true);
  } finally { s.close(); }
});
