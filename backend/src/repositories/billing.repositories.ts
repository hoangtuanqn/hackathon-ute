import { PLAN_DAYS } from '../constants/plans.js';
import prisma from '../configs/prisma.js';

const invoiceFields = { id: true, code: true, plan: true, amountVnd: true, status: true, expiresAt: true, paidAt: true, createdAt: true } as const;

export const billingRepository = {
  account: (userId: string) => prisma.user.findUnique({ where: { id: userId }, select: { plan: true, planExpiresAt: true } }),
  runsSince: (userId: string, since: Date) => prisma.run.count({ where: { userId, createdAt: { gte: since } } }),

  invoices: (userId: string, take: number) => prisma.invoice.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take, select: invoiceFields }),
  invoice: (userId: string, id: string) => prisma.invoice.findFirst({ where: { id, userId }, select: invoiceFields }),
  openInvoice: (userId: string, plan: string, amountVnd: number, validUntil: Date) =>
    prisma.invoice.findFirst({ where: { userId, plan, amountVnd, status: 'pending', expiresAt: { gt: validUntil } }, select: invoiceFields }),
  createInvoice: (data: { userId: string; code: string; plan: string; amountVnd: number; expiresAt: Date }) => prisma.invoice.create({ data, select: invoiceFields }),
  pendingInvoices: (since: Date) => prisma.invoice.findMany({ where: { status: 'pending', createdAt: { gte: since } }, select: { id: true, code: true, amountVnd: true } }),

  /** Marks the invoice paid and grants the plan, once. A renewal adds to the time left. */
  markPaid: (invoiceId: string, sepayTxId: string) =>
    prisma.$transaction(async (tx) => {
      const claimed = await tx.invoice.updateMany({ where: { id: invoiceId, status: 'pending' }, data: { status: 'paid', paidAt: new Date(), sepayTxId } });
      if (!claimed.count) return;
      const { userId, plan } = await tx.invoice.findUniqueOrThrow({ where: { id: invoiceId }, select: { userId: true, plan: true } });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { plan: true, planExpiresAt: true } });
      const left = user.plan === plan && user.planExpiresAt ? user.planExpiresAt.getTime() : 0;
      const planExpiresAt = new Date(Math.max(Date.now(), left) + PLAN_DAYS * 24 * 60 * 60 * 1000);
      await tx.user.update({ where: { id: userId }, data: { plan, planExpiresAt } });
    }),

  downgrade: (userId: string) => prisma.user.update({ where: { id: userId }, data: { plan: 'starter', planExpiresAt: null } }),
};
