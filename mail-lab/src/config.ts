import 'dotenv/config';

const trimSlash = (s: string) => s.replace(/\/+$/, '');

export const config = {
  // not PORT: `PORT=... npm run dev` meant for the backend must not move this server
  PORT: Number(process.env.MAIL_LAB_PORT ?? 4500),
  // holds an API key and can start model calls, so it is local-only unless you say otherwise
  HOST: process.env.MAIL_LAB_HOST ?? '127.0.0.1',
  BITHAWK_URL: trimSlash(process.env.BITHAWK_URL ?? 'http://localhost:4000/api/v1'),
  BITHAWK_WEB_URL: trimSlash(process.env.BITHAWK_WEB_URL ?? 'http://localhost:5173'),
  BITHAWK_API_KEY: process.env.BITHAWK_API_KEY ?? '',
  AI_URL: trimSlash(process.env.AI_URL ?? 'http://localhost:8000'),
  AI_INTERNAL_KEY: process.env.AI_INTERNAL_KEY ?? '',
};
