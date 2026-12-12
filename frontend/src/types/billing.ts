export interface PlanDef {
  id: 'starter' | 'team';
  name: string;
  priceCents: number;
  runsPerMonth: number;
  telegram: boolean;
  features: string[];
}

export interface TransactionRow {
  id: string;
  type: 'topup' | 'plan_change';
  amountCents: number;
  balanceAfterCents: number;
  description: string;
  createdAt: string;
}

export interface BillingOverview {
  plan: PlanDef;
  balanceCents: number;
  runsThisMonth: number;
  plans: PlanDef[];
  topupAmountsCents: number[];
  transactions: TransactionRow[];
}
