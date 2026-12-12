import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { runLimiter } from './rateLimit.middlewares.js';

test('runLimiter caps each user separately and keeps the error shape', async () => {
  const app = express();
  app.use((req, res, next) => { res.locals.userId = req.header('x-user'); next(); });
  app.post('/', runLimiter, (_req, res) => void res.json({ ok: true }));
  const server = app.listen(0);
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  const hit = (u: string) => fetch(url, { method: 'POST', headers: { 'x-user': u } });
  try {
    for (let i = 0; i < 40; i++) assert.equal((await hit('a')).status, 200);
    const over = await hit('a');
    assert.equal(over.status, 429);
    assert.deepEqual(await over.json(), { error: { message: 'Too many runs. Try again later.' } });
    assert.equal((await hit('b')).status, 200);
  } finally {
    server.close();
  }
});
