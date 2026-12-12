import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { errorHandler } from './error.middlewares.js';
import { AppError } from '../utils/appError.js';

test('errorHandler keeps AppError messages but hides internal details', async () => {
  const app = express();
  app.get('/known', () => { throw new AppError(404, 'Run not found'); });
  app.get('/internal', () => { throw new Error('AI server 401: {"key":"sk-secret"} at mysql://root:pw@host'); });
  app.use(errorHandler);
  const server = app.listen(0);
  const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const origError = console.error;
  console.error = () => undefined; // the handler logs the real error on purpose
  try {
    const known = await fetch(`${base}/known`);
    assert.equal(known.status, 404);
    assert.deepEqual(await known.json(), { error: { message: 'Run not found' } });
    const internal = await fetch(`${base}/internal`);
    const text = await internal.text();
    assert.ok(!text.includes('sk-secret') && !text.includes('mysql://'), text);
  } finally {
    console.error = origError;
    server.close();
  }
});
