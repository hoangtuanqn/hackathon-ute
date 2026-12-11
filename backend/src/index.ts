import cors from 'cors';
import express from 'express';
import { env } from './configs/env.js';
import { errorHandler } from './middlewares/error.middlewares.js';
import { rootRouter } from './routes/root.routes.js';

const app = express();
app.use(cors(), express.json());
app.use('/api/v1', rootRouter);
app.use(errorHandler);

app.listen(env.PORT, () => console.log(`backend :${env.PORT}`));
