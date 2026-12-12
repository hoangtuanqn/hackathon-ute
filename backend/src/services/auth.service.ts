import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { env } from '../configs/env.js';
import { userRepository } from '../repositories/user.repositories.js';
import { AppError } from '../utils/appError.js';

const google = new OAuth2Client();
export const SESSION_DAYS = 7;

export const authService = {
  async loginWithGoogle(idToken: string) {
    const ticket = await google
      .verifyIdToken({ idToken, audience: env.GOOGLE_CLIENT_ID })
      .catch(() => { throw new AppError(401, 'Invalid Google token'); });
    const p = ticket.getPayload();
    if (!p?.sub || !p.email || !p.email_verified) throw new AppError(401, 'Google account email is not verified');
    const user = await userRepository.upsertByGoogle({ googleId: p.sub, email: p.email, name: p.name ?? p.email, avatarUrl: p.picture ?? null });
    return { user, token: jwt.sign({ sub: user.id }, env.JWT_SECRET, { expiresIn: `${SESSION_DAYS}d` }) };
  },
  me: (id: string) => userRepository.findById(id),
};
