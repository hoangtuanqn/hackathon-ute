import { randomBytes } from 'node:crypto';
import { env } from '../configs/env.js';
import { INVOICE_MINUTES, isPlanId, PLANS, type PlanId } from '../constants/plans.js';
import { billingRepository as repo } from '../repositories/billing.repositories.js';
import { AppError } from '../utils/appError.js';
import { qrUrl, sepayReady } from './sepay.client.js';

export const monthStart = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };

type InvoiceRow = NonNullable<Awaited<ReturnType<typeof repo.invoice>>>;

const toInvoice = (i: InvoiceRow) => ({
  ...i,
  status: i.status === 'pending' && i.expiresAt.getTime() < Date.now() ? 'expired' : i.status,
  qrUrl: qrUrl(i.amountVnd, i.code),
  bank: env.SEPAY_BANK,
  accountNumber: env.SEPAY_ACCOUNT_NUMBER,
});

export const billingService = {
  async account(userId: string) {
    const a = await repo.account(userId);
    if (!a) throw new AppError(401, 'Not authenticated');
    const lapsed = a.planExpiresAt !== null && a.planExpiresAt.getTime() < Date.now();
    const plan = !lapsed && isPlanId(a.plan) ? PLANS[a.plan] : PLANS.starter;
    return { plan, planExpiresAt: plan.priceVnd ? a.planExpiresAt : null, runsThisMonth: await repo.runsSince(userId, monthStart()) };
  },

  async overview(userId: string) {
    const [acc, invoices] = await Promise.all([this.account(userId), repo.invoices(userId, 20)]);
    return { ...acc, plans: Object.values(PLANS), invoices: invoices.map(toInvoice) };
  },

  /** Throws 402 when the plan's monthly run quota is used up. */
  async assertCanRun(userId: string) {
    const { plan, runsThisMonth } = await this.account(userId);
    if (runsThisMonth >= plan.runsPerMonth) throw new AppError(402, `Monthly run limit reached on the ${plan.name} plan. Upgrade to continue.`);
  },

  /** A bill to buy or renew a paid plan. An unpaid one that is still valid is reused. */
  async createInvoice(userId: string, planId: PlanId) {
    const plan = PLANS[planId];
    if (!plan.priceVnd) throw new AppError(400, 'This plan is free');
    if (!sepayReady()) throw new AppError(503, 'Payments are not configured');
    const open = await repo.openInvoice(userId, planId, plan.priceVnd, new Date(Date.now() + 60_000));
    const invoice = open ?? (await repo.createInvoice({
      userId,
      code: `BH${randomBytes(4).toString('hex').toUpperCase()}`,
      plan: planId,
      amountVnd: plan.priceVnd,
      expiresAt: new Date(Date.now() + INVOICE_MINUTES * 60_000),
    }));
    return toInvoice(invoice);
  },

  async invoice(userId: string, id: string) {
    const invoice = await repo.invoice(userId, id);
    if (!invoice) throw new AppError(404, 'Invoice not found');
    return toInvoice(invoice);
  },

  /** Moving down is free, immediate and not refunded. */
  async downgrade(userId: string) {
    await repo.downgrade(userId);
    return this.overview(userId);
  },
};
