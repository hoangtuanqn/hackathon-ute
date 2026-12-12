export type PlanId = 'starter' | 'team';

export interface PlanDef {
  id: PlanId;
  name: string;
  priceCents: number; // per month, USD
  runsPerMonth: number;
  telegram: boolean;
  features: string[];
}

export const PLANS: Record<PlanId, PlanDef> = {
  starter: { id: 'starter', name: 'Starter', priceCents: 0, runsPerMonth: 50, telegram: false, features: ['50 playground runs / month', 'Schema and rate limits', '7-day audit log', 'Approvals on the web'] },
  team: { id: 'team', name: 'Team', priceCents: 4900, runsPerMonth: 5000, telegram: true, features: ['5,000 playground runs / month', 'LLM guard and PII masking', 'Agent Firewall with Telegram approvals', '90-day audit log'] },
};

export const isPlanId = (v: string): v is PlanId => v in PLANS;
export const TOPUP_AMOUNTS_CENTS = [1000, 2500, 5000, 10000] as const;
