import type { Prisma } from '../generated/prisma/client.js';
import prisma from '../configs/prisma.js';

const publicFields = { id: true, name: true, baseUrl: true, routes: true, createdAt: true } as const;

export const guardRepository = {
  create: (d: { userId: string; name: string; baseUrl: string; keyHash: string; secret: string | null; routes: Prisma.InputJsonValue }) =>
    prisma.guardApi.create({ data: d, select: publicFields }),
  count: (userId: string) => prisma.guardApi.count({ where: { userId } }),
  list: (userId: string) => prisma.guardApi.findMany({ where: { userId }, select: publicFields, orderBy: { createdAt: 'desc' }, take: 10 }),
  findByKeyHash: (keyHash: string) => prisma.guardApi.findUnique({ where: { keyHash }, select: { id: true, baseUrl: true, routes: true, secret: true } }),
  updateRoutes: (id: string, userId: string, routes: Prisma.InputJsonValue) => prisma.guardApi.updateMany({ where: { id, userId }, data: { routes } }),
  remove: (id: string, userId: string) => prisma.guardApi.deleteMany({ where: { id, userId } }),
  addLog: (d: { apiId: string; method: string; path: string; status: number; rule: string }) => prisma.guardLog.create({ data: d, select: { id: true } }),
  logs: (apiId: string, userId: string) =>
    prisma.guardLog.findMany({ where: { apiId, api: { userId } }, select: { id: true, method: true, path: true, status: true, rule: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 20 }),
};
