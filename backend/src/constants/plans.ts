export type PlanId = 'starter' | 'team';

export interface PlanDef {
  id: PlanId;
  name: string;
  priceVnd: number; // per PLAN_DAYS
  runsPerMonth: number;
  apiRequestsPerMonth: number; // 0 = no public API
  telegram: boolean;
  features: string[];
}

export const PLANS: Record<PlanId, PlanDef> = {
  starter: { id: 'starter', name: 'Starter', priceVnd: 0, runsPerMonth: 50, apiRequestsPerMonth: 0, telegram: false, features: ['50 playground runs / month', 'Schema and rate limits', '7-day audit log', 'Approvals on the web'] },
  team: { id: 'team', name: 'Team', priceVnd: 199_000, runsPerMonth: 5000, apiRequestsPerMonth: 10_000, telegram: true, features: ['5,000 playground runs / month', 'LLM guard and PII masking', 'Agent Firewall with Telegram approvals', '90-day audit log', 'API access: 10,000 requests / month'] },
};

export const isPlanId = (v: string): v is PlanId => v in PLANS;
export const PLAN_DAYS = 30;
export const INVOICE_MINUTES = 30;
