import { Router } from 'express';
import { googleLogin, logout, me } from '../controllers/auth.controllers.js';
import { requireAuth } from '../middlewares/auth.middlewares.js';
import { googleLoginBody } from '../rules/requests/auth.request.js';
import { validate } from '../utils/validation.js';

export const authRouter = Router();
authRouter.post('/google', validate(googleLoginBody), googleLogin);
authRouter.post('/logout', logout);
authRouter.get('/me', requireAuth, me);
