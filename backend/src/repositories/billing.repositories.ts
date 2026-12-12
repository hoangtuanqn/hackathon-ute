import prisma from '../configs/prisma.js';

export const billingRepository = {
  account: (userId: string) => prisma.user.findUnique({ where: { id: userId }, select: { plan: true, balanceCents: true } }),
  runsSince: (userId: string, since: Date) => prisma.run.count({ where: { userId, createdAt: { gte: since } } }),
  transactions: (userId: string, take: number) =>
    prisma.transaction.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take, select: { id: true, type: true, amountCents: true, balanceAfterCents: true, description: true, createdAt: true } }),

  /** Credit the wallet and record it in one transaction. */
  topup: (userId: string, amountCents: number) =>
    prisma.$transaction(async (tx) => {
      const u = await tx.user.update({ where: { id: userId }, data: { balanceCents: { increment: amountCents } }, select: { balanceCents: true } });
      await tx.transaction.create({ data: { userId, type: 'topup', amountCents, balanceAfterCents: u.balanceCents, description: 'Wallet top-up (simulated)' } });
      return u.balanceCents;
    }),

  /** Charge and switch plan atomically. Returns null if the balance is too low (checked in the same statement). */
  changePlan: (userId: string, plan: string, chargeCents: number, description: string) =>
    prisma.$transaction(async (tx) => {
      const ok = await tx.user.updateMany({ where: { id: userId, balanceCents: { gte: chargeCents } }, data: { plan, balanceCents: { decrement: chargeCents } } });
      if (!ok.count) return null;
      const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { balanceCents: true } });
      await tx.transaction.create({ data: { userId, type: 'plan_change', amountCents: -chargeCents, balanceAfterCents: u.balanceCents, description } });
      return u.balanceCents;
    }),
};
