import prisma from '../configs/prisma.js';

const publicFields = { id: true, name: true, hint: true, status: true, expiresAt: true, lastUsedAt: true, createdAt: true } as const;

export const apiKeyRepository = {
  create: (data: { userId: string; name: string; keyHash: string; hint: string; expiresAt: Date | null }) => prisma.apiKey.create({ data, select: publicFields }),
  count: (userId: string) => prisma.apiKey.count({ where: { userId } }),
  list: (userId: string) => prisma.apiKey.findMany({ where: { userId }, select: publicFields, orderBy: { createdAt: 'desc' }, take: 10 }),
  setStatus: (id: string, userId: string, status: string) => prisma.apiKey.updateMany({ where: { id, userId }, data: { status } }),
  remove: (id: string, userId: string) => prisma.apiKey.deleteMany({ where: { id, userId } }),
  findByHash: (keyHash: string) => prisma.apiKey.findUnique({ where: { keyHash }, select: { id: true, userId: true, status: true, expiresAt: true } }),
  countRequests: (userId: string, since: Date) => prisma.apiRequest.count({ where: { userId, createdAt: { gte: since } } }),
  async recordRequest(data: { id: string; userId: string; apiKeyId: string; endpoint: string; status: number }) {
    // updateMany: the key may have been deleted while the request ran
    const { count } = await prisma.apiKey.updateMany({ where: { id: data.apiKeyId }, data: { lastUsedAt: new Date() } });
    await prisma.apiRequest.create({ data: { ...data, apiKeyId: count ? data.apiKeyId : null }, select: { id: true } });
  },
};
