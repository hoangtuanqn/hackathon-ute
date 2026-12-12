import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middlewares.js';
import { authRouter } from './auth.routes.js';
import { chatRouter } from './chat.routes.js';

export const rootRouter = Router();
rootRouter.get('/health', (_req, res) => void res.json({ ok: true }));
rootRouter.use('/auth', authRouter);
rootRouter.use('/chat', requireAuth, chatRouter);
