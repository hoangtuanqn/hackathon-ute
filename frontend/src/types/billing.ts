export interface PlanDef {
  id: 'starter' | 'team';
  name: string;
  priceVnd: number;
  runsPerMonth: number;
  telegram: boolean;
  features: string[];
}

export interface Invoice {
  id: string;
  code: string;
  plan: PlanDef['id'];
  amountVnd: number;
  status: 'pending' | 'paid' | 'expired';
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  qrUrl: string;
  bank: string;
  accountNumber: string;
}

export interface BillingOverview {
  plan: PlanDef;
  planExpiresAt: string | null;
  runsThisMonth: number;
  plans: PlanDef[];
  invoices: Invoice[];
}
