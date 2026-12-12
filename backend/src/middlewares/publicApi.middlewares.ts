// The front door of the public API: request id, key, plan, rate limit, quota, request log.
// No database import here, so it can be tested with a fake store.
import { randomBytes } from 'node:crypto';
import express, { type ErrorRequestHandler, type RequestHandler, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { ZodType } from 'zod';
import { hashApiKey, keyUsable } from '../services/apiKey.keys.js';
import { AppError } from '../utils/appError.js';

export const PUBLIC_PATHS = ['/api/v1/shield'];

export interface GateStore {
  findKey(hash: string): Promise<{ id: string; userId: string; status: string; expiresAt: Date | null } | null>;
  /** `limit` 0 means the plan has no public API. */
  quota(userId: string): Promise<{ limit: number; used: number }>;
  record(row: { id: string; userId: string; apiKeyId: string; endpoint: string; status: number; blocked: boolean }): Promise<void>;
}

const ERROR_TYPES: Record<number, string> = { 401: 'authentication_error', 402: 'billing_error', 403: 'permission_error', 404: 'not_found_error', 413: 'request_too_large', 429: 'rate_limit_error' };

export const publicError = (status: number, message: string, requestId: string) => ({
  type: 'error',
  error: { type: ERROR_TYPES[status] ?? (status >= 500 ? 'api_error' : 'invalid_request_error'), message },
  request_id: requestId,
});

const fail = (res: Response, status: number, message: string) => void res.status(status).json(publicError(status, message, String(res.locals.requestId)));

export const requestId: RequestHandler = (_req, res, next) => {
  res.locals.requestId = `req_${randomBytes(16).toString('hex')}`;
  res.setHeader('request-id', res.locals.requestId as string);
  next();
};

/** Mounted before the global JSON parser: 200,000 characters of Vietnamese do not fit in its 100kb. */
export const publicBody: RequestHandler[] = [requestId, express.json({ limit: '1mb' })];

export function createPublicGate(store: GateStore, { perMinute = 60 }: { perMinute?: number } = {}): RequestHandler[] {
  const authenticate: RequestHandler = async (req, res, next) => {
    const key = req.get('x-api-key');
    if (!key) return fail(res, 401, 'Missing API key. Send it in the x-api-key header.');
    const row = await store.findKey(hashApiKey(key));
    if (!row || !keyUsable(row)) return fail(res, 401, 'Invalid, disabled or expired x-api-key.');
    const quota = await store.quota(row.userId);
    if (!quota.limit) return fail(res, 403, 'Your plan does not include API access.');
    Object.assign(res.locals, { userId: row.userId, apiKeyId: row.id, quota });
    next();
  };

  const rateHeaders = (req: Parameters<RequestHandler>[0], res: Response) => {
    const { limit, remaining, resetTime } = (req as unknown as { rateLimit: { limit: number; remaining: number; resetTime?: Date } }).rateLimit;
    const reset = resetTime ?? new Date(Date.now() + 60_000);
    res.setHeader('bithawk-ratelimit-requests-limit', limit);
    res.setHeader('bithawk-ratelimit-requests-remaining', remaining);
    res.setHeader('bithawk-ratelimit-requests-reset', reset.toISOString());
    return reset;
  };

  const limiter = rateLimit({
    windowMs: 60 * 1000,
    limit: perMinute,
    standardHeaders: false,
    legacyHeaders: false,
    keyGenerator: (_req, res) => String(res.locals.userId),
    validate: { keyGeneratorIpFallback: false },
    handler: (req, res) => {
      const reset = rateHeaders(req, res);
      res.setHeader('retry-after', Math.max(1, Math.ceil((reset.getTime() - Date.now()) / 1000)));
      fail(res, 429, 'Too many requests. Try again later.');
    },
  });

  // shortcut: count then record, so concurrent requests can overshoot by up to one minute's limit
  const count: RequestHandler = (req, res, next) => {
    rateHeaders(req, res);
    const { quota, userId, apiKeyId, requestId: id } = res.locals as { quota: { limit: number; used: number }; userId: string; apiKeyId: string; requestId: string };
    if (quota.used >= quota.limit) return fail(res, 402, 'Monthly API request limit reached.');
    const endpoint = `${req.method} ${req.originalUrl.split('?')[0]}`.slice(0, 200);
    const record = () => void store.record({ id, userId, apiKeyId, endpoint, status: res.statusCode, blocked: res.locals.blocked === true }).catch((err) => console.error('api request log failed', err));
    // 'close' fires even when the client hangs up before the reply, but not again if it did so during the key lookup
    if (res.destroyed || req.socket.destroyed) record();
    else res.on('close', record);
    next();
  };

  return [authenticate, limiter, count];
}

export const validatePublic =
  (schema: ZodType): RequestHandler =>
  (req, _res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, parsed.error.issues.map((i) => `${i.path.join('.') || '(body)'}: ${i.message}`).join('; '));
    req.body = parsed.data;
    next();
  };

export const publicErrorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  // AppError and the body parser both carry a status; anything else is our fault and stays in the log
  const status = (err as { status?: number }).status;
  // a 503 we raise on purpose tells the caller what to do, so its message is kept
  if (status && (status < 500 || (status === 503 && err instanceof AppError))) return fail(res, status, (err as Error).message);
  console.error(err);
  fail(res, err instanceof AppError ? err.status : 500, 'Internal error. Please try again.');
};
