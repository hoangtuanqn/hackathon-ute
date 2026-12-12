import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './configs/env.js';
import { errorHandler } from './middlewares/error.middlewares.js';
import { PUBLIC_PATHS, publicBody, publicErrorHandler } from './middlewares/publicApi.middlewares.js';
import { notificationService } from './services/notification.service.js';
import { startPaymentPolling } from './services/payment/poller.js';
import { startPolling } from './services/telegram.client.js';
import { rootRouter } from './routes/root.routes.js';

const app = express();
// prod runs behind our nginx: take the client IP it forwards, or all users share one rate limit
if (env.IS_PROD) app.set('trust proxy', 1);
app.use(helmet(), cors());
app.use(PUBLIC_PATHS, publicBody);
app.use(express.json(), cookieParser());
app.use('/api/v1', rootRouter);
app.use(PUBLIC_PATHS, publicErrorHandler);
app.use(errorHandler);

startPolling((u) => notificationService.handleUpdate(u));
startPaymentPolling();
app.listen(env.PORT, () => console.log(`backend :${env.PORT}`));
