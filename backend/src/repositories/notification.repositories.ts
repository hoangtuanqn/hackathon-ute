import prisma from '../configs/prisma.js';

const select = { telegramChatId: true, telegramName: true, notifyApprovals: true, notifyBlocks: true } as const;

export const notificationRepository = {
  get: (userId: string) => prisma.notificationSetting.upsert({ where: { userId }, create: { userId }, update: {}, select }),
  updatePrefs: (userId: string, data: { notifyApprovals?: boolean; notifyBlocks?: boolean }) =>
    prisma.notificationSetting.upsert({ where: { userId }, create: { userId, ...data }, update: data, select }),
  unlink: (userId: string) => prisma.notificationSetting.updateMany({ where: { userId }, data: { telegramChatId: null, telegramName: null } }),
  link: (userId: string, chatId: string, name: string | null) =>
    prisma.notificationSetting.upsert({ where: { userId }, create: { userId, telegramChatId: chatId, telegramName: name }, update: { telegramChatId: chatId, telegramName: name }, select }),
  userByChat: (chatId: string) => prisma.notificationSetting.findFirst({ where: { telegramChatId: chatId }, select: { userId: true } }),

  createCode: (userId: string, code: string, expiresAt: Date) =>
    prisma.$transaction([prisma.telegramLinkCode.deleteMany({ where: { userId } }), prisma.telegramLinkCode.create({ data: { code, userId, expiresAt }, select: { code: true } })]),
  /** One-time: the code is deleted whether or not it was still valid. */
  consumeCode: async (code: string) => {
    const row = await prisma.telegramLinkCode.findUnique({ where: { code } });
    if (!row) return null;
    await prisma.telegramLinkCode.deleteMany({ where: { code } });
    return row.expiresAt > new Date() ? row.userId : null;
  },
};
