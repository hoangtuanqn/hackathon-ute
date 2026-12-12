import type { BillingOverview, PlanDef } from '@/types/billing';
import { http } from '@/utils/axiosInstance';

export const billingRequest = () => http.get<BillingOverview>('/billing').then((r) => r.data);
export const topupRequest = (amountCents: number) => http.post<BillingOverview>('/billing/topup', { amountCents }).then((r) => r.data);
export const changePlanRequest = (plan: PlanDef['id']) => http.post<BillingOverview>('/billing/plan', { plan }).then((r) => r.data);
