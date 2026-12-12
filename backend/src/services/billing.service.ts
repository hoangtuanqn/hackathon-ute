import { isPlanId, PLANS, TOPUP_AMOUNTS_CENTS, type PlanId } from '../constants/plans.js';
import { billingRepository as repo } from '../repositories/billing.repositories.js';
import { AppError } from '../utils/appError.js';

const monthStart = () => { const d = new Date(); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)); };

export const billingService = {
  async account(userId: string) {
    const a = await repo.account(userId);
    if (!a) throw new AppError(401, 'Not authenticated');
    const plan = isPlanId(a.plan) ? PLANS[a.plan] : PLANS.starter;
    return { plan, balanceCents: a.balanceCents, runsThisMonth: await repo.runsSince(userId, monthStart()) };
  },

  async overview(userId: string) {
    const [acc, transactions] = await Promise.all([this.account(userId), repo.transactions(userId, 20)]);
    return { ...acc, plans: Object.values(PLANS), topupAmountsCents: TOPUP_AMOUNTS_CENTS, transactions };
  },

  /** Throws 402 when the plan's monthly run quota is used up. */
  async assertCanRun(userId: string) {
    const { plan, runsThisMonth } = await this.account(userId);
    if (runsThisMonth >= plan.runsPerMonth) throw new AppError(402, `Monthly run limit reached on the ${plan.name} plan. Upgrade to continue.`);
  },

  async topup(userId: string, amountCents: number) {
    await repo.topup(userId, amountCents);
    return this.overview(userId);
  },

  async changePlan(userId: string, planId: PlanId) {
    const { plan: current } = await this.account(userId);
    if (current.id === planId) throw new AppError(409, `You are already on the ${current.name} plan`);
    const target = PLANS[planId];
    // upgrading charges the wallet; moving down is free and not refunded (simulated billing)
    const charge = target.priceCents > current.priceCents ? target.priceCents : 0;
    const ok = await repo.changePlan(userId, planId, charge, `${target.priceCents > current.priceCents ? 'Upgrade' : 'Change'} to ${target.name} plan (simulated)`);
    if (ok === null) throw new AppError(402, 'Insufficient balance. Top up your wallet first.');
    return this.overview(userId);
  },
};
