import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';
import { env } from './env.js';

const prisma = new PrismaClient({ adapter: new PrismaMariaDb(env.DATABASE_URL) });

export default prisma;
