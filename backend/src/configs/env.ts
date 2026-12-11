import 'dotenv/config';

export const env = {
  PORT: Number(process.env.PORT ?? 4000),
  AI_URL: process.env.AI_URL ?? 'http://localhost:8000',
  DATABASE_URL: process.env.DATABASE_URL ?? 'mysql://root:hackathon@localhost:3306/hackathon',
};
