import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './configs/env.js';
import { errorHandler } from './middlewares/error.middlewares.js';
import { rootRouter } from './routes/root.routes.js';

const app = express();
app.use(helmet(), cors(), express.json(), cookieParser());
app.use('/api/v1', rootRouter);
app.use(errorHandler);

app.listen(env.PORT, () => console.log(`backend :${env.PORT}`));
