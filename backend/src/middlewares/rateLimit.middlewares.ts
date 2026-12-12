import type { RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';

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
