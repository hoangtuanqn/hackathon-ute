import 'dotenv/config';

export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  AI_INTERNAL_KEY: process.env.AI_INTERNAL_KEY ?? '',
  AI_URL: process.env.AI_URL ?? 'http://localhost:8000',
  DATABASE_URL: process.env.DATABASE_URL ?? 'mysql://root:hackathon@localhost:3306/hackathon',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  JWT_SECRET: process.env.JWT_SECRET ?? '',
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN ?? '',
  TELEGRAM_BOT_USERNAME: (process.env.TELEGRAM_BOT_USERNAME ?? '').replace(/^@/, ''),
  SEPAY_API_KEY: process.env.SEPAY_API_KEY ?? '',
  SEPAY_ACCOUNT_NUMBER: process.env.SEPAY_ACCOUNT_NUMBER ?? '',
  SEPAY_BANK: process.env.SEPAY_BANK ?? 'MBBank',
  IS_PROD: process.env.NODE_ENV === 'production',
};

if (!env.JWT_SECRET) throw new Error('JWT_SECRET is required (see .env.example)');
