import prisma from '../configs/prisma.js';

const select = { id: true, email: true, name: true, avatarUrl: true } as const;

export const userRepository = {
  upsertByGoogle: (d: { googleId: string; email: string; name: string; avatarUrl: string | null }) =>
    prisma.user.upsert({
      where: { googleId: d.googleId },
      create: d,
      update: { email: d.email, name: d.name, avatarUrl: d.avatarUrl },
      select,
    }),
  findById: (id: string) => prisma.user.findUnique({ where: { id }, select }),
};
