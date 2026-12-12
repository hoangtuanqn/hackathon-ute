import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../configs/env.js';
import { AppError } from '../utils/appError.js';

export const COOKIE = 'bh_session';

export const requireAuth: RequestHandler = (req, res, next) => {
  const token = (req.cookies as Record<string, string | undefined>)[COOKIE];
  try {
    if (!token) throw new Error('no token');
    res.locals.userId = (jwt.verify(token, env.JWT_SECRET) as { sub: string }).sub;
    next();
  } catch {
    throw new AppError(401, 'Not authenticated');
  }
};
