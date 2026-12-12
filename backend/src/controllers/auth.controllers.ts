import type { CookieOptions, RequestHandler } from 'express';
import { env } from '../configs/env.js';
import { COOKIE } from '../middlewares/auth.middlewares.js';
import type { GoogleLoginBody } from '../rules/requests/auth.request.js';
import { authService, SESSION_DAYS } from '../services/auth.service.js';
import { AppError } from '../utils/appError.js';

const cookieOpts: CookieOptions = { httpOnly: true, sameSite: 'lax', secure: env.IS_PROD, path: '/' };

export const googleLogin: RequestHandler = async (req, res) => {
  const { user, token } = await authService.loginWithGoogle((req.body as GoogleLoginBody).idToken);
  res.cookie(COOKIE, token, { ...cookieOpts, maxAge: SESSION_DAYS * 864e5 }).json({ user });
};

export const me: RequestHandler = async (_req, res) => {
  const user = await authService.me(res.locals.userId as string);
  if (!user) throw new AppError(401, 'Not authenticated');
  res.json({ user });
};

export const logout: RequestHandler = (_req, res) => {
  res.clearCookie(COOKIE, cookieOpts).json({ ok: true });
};
