import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.middlewares.js';
import { apiLimiter, authLimiter } from '../middlewares/rateLimit.middlewares.js';
import { apiKeyRouter } from './apiKey.routes.js';
import { authRouter } from './auth.routes.js';
import { billingRouter } from './billing.routes.js';
import { dashboardRouter } from './dashboard.routes.js';
import { notificationRouter } from './notification.routes.js';
import { playgroundRouter } from './playground.routes.js';
import { chatRouter } from './chat.routes.js';
import { riskRouter } from './risk.routes.js';
import { shieldRouter } from './shield.routes.js';
import { publicGate } from '../middlewares/publicGate.js';
import { guardRouter } from './guard.routes.js';
import { demoShopRouter } from './demoShop.routes.js';

export const rootRouter = Router();
rootRouter.use(apiLimiter);
rootRouter.get('/health', (_req, res) => void res.json({ ok: true }));
rootRouter.use('/auth', authLimiter, authRouter);
rootRouter.use('/api-keys', requireAuth, apiKeyRouter);
rootRouter.use('/billing', requireAuth, billingRouter);
rootRouter.use('/dashboard', requireAuth, dashboardRouter);
rootRouter.use('/notifications', requireAuth, notificationRouter);
rootRouter.use('/playground', requireAuth, playgroundRouter);
rootRouter.use('/chat', requireAuth, chatRouter);
rootRouter.use('/risk-check', requireAuth, riskRouter);
rootRouter.use('/guard', guardRouter); // signs in per route: /proxy uses an API key
rootRouter.use('/shield', publicGate, shieldRouter); // public API: x-api-key
rootRouter.use('/demo-shop', demoShopRouter);
