import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import { publicError } from './publicApi.middlewares.js';

/** Per-user cap on runs: each run costs model calls. Routes using it must sit behind requireAuth. */
export const runLimiter: RequestHandler = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (_req, res) => String(res.locals.userId),
  validate: { keyGeneratorIpFallback: false },
  handler: (_req, res) => void res.status(429).json({ error: { message: 'Too many runs. Try again later.' } }),
});

// public API requests already carry a request id and must get the public error shape
const tooMany: RequestHandler = (_req, res) => {
  const message = 'Too many requests. Try again later.';
  const id = res.locals.requestId as string | undefined;
  res.status(429).json(id ? publicError(429, message, id) : { error: { message } });
};

// shortcut: keyed by IP; behind a reverse proxy set `app.set('trust proxy', ...)` or every client shares one bucket
/** Floor for the whole API: slows scraping and brute force without touching normal use. */
export const apiLimiter: RequestHandler = rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false, handler: tooMany });
/** Per API key on the guard proxy; rotating fake keys still hits the per-IP floor above. */
export const guardLimiter: RequestHandler = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false, keyGenerator: (req) => String(req.headers['x-guard-key'] ?? '').slice(0, 64), validate: { keyGeneratorIpFallback: false }, handler: tooMany });
/** Tighter cap for sign-in. */
export const authLimiter: RequestHandler = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false, handler: tooMany });
