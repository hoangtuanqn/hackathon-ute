import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middlewares.js';
import { apiLimiter, authLimiter } from '../middlewares/rateLimit.middlewares.js';
import { authRouter } from './auth.routes.js';
import { billingRouter } from './billing.routes.js';
import { dashboardRouter } from './dashboard.routes.js';
import { notificationRouter } from './notification.routes.js';
import { playgroundRouter } from './playground.routes.js';
import { chatRouter } from './chat.routes.js';

export const rootRouter = Router();
rootRouter.use(apiLimiter);
rootRouter.get('/health', (_req, res) => void res.json({ ok: true }));
rootRouter.use('/auth', authLimiter, authRouter);
rootRouter.use('/billing', requireAuth, billingRouter);
rootRouter.use('/dashboard', requireAuth, dashboardRouter);
rootRouter.use('/notifications', requireAuth, notificationRouter);
rootRouter.use('/playground', requireAuth, playgroundRouter);
rootRouter.use('/chat', requireAuth, chatRouter);
