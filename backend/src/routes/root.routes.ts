import { Router } from 'express';
import { chatRouter } from './chat.routes.js';

export const rootRouter = Router();
rootRouter.get('/health', (_req, res) => void res.json({ ok: true }));
rootRouter.use('/chat', chatRouter);
