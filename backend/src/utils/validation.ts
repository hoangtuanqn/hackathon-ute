import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { HTTP_STATUS } from '../constants/httpStatus.js';

/** Validates req.body (default) or req.query. Parsed query lands in res.locals.query (Express 5 makes req.query read-only). */
export const validate =
  (schema: ZodType, source: 'body' | 'query' = 'body'): RequestHandler =>
  (req, res, next) => {
    const parsed = schema.safeParse(source === 'body' ? req.body : req.query);
    if (!parsed.success) return void res.status(HTTP_STATUS.BAD_REQUEST).json({ error: { message: 'Validation failed', details: parsed.error.flatten() } });
    if (source === 'body') req.body = parsed.data;
    else res.locals.query = parsed.data;
    next();
  };
