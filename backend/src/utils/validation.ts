import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { HTTP_STATUS } from '../constants/httpStatus.js';

export const validate =
  (schema: ZodType): RequestHandler =>
  (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return void res.status(HTTP_STATUS.BAD_REQUEST).json({ error: { message: 'Validation failed', details: parsed.error.flatten() } });
    req.body = parsed.data;
    next();
  };
