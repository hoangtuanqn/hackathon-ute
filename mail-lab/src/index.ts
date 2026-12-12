import { readFileSync } from 'node:fs';
import { transformSync } from 'esbuild';
import express from 'express';
import { config } from './config.js';
import { errorHandler } from './http.js';
import { api } from './routes.js';

const app = express();
app.use(express.json({ limit: '100kb' }));

// The page is one HTML file and one TypeScript file; the script is turned into JavaScript when it is asked for.
const ui = (file: string) => new URL(`./ui/${file}`, import.meta.url);
app.get('/', (_req, res) => void res.type('html').send(readFileSync(ui('index.html'))));
app.get('/app.js', (_req, res) => void res.type('js').send(transformSync(readFileSync(ui('app.ts'), 'utf8'), { loader: 'ts', target: 'es2022' }).code));
app.use('/api', api);
app.use(errorHandler);

app.listen(config.PORT, config.HOST, () => {
  console.log(`mail-lab http://${config.HOST}:${config.PORT}`);
  if (!config.BITHAWK_API_KEY) console.warn('mail-lab: BITHAWK_API_KEY is empty, so Shield mode cannot run. See mail-lab/.env.example.');
});
