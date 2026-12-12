import type { BillingOverview, Invoice, PlanDef } from '@/types/billing';
import { http } from '@/utils/axiosInstance';

export const billingRequest = () => http.get<BillingOverview>('/billing').then((r) => r.data);
export const createInvoiceRequest = (plan: PlanDef['id']) => http.post<Invoice>('/billing/invoices', { plan }).then((r) => r.data);
export const invoiceRequest = (id: string) => http.get<Invoice>(`/billing/invoices/${id}`).then((r) => r.data);
export const downgradeRequest = () => http.post<BillingOverview>('/billing/plan', { plan: 'starter' }).then((r) => r.data);
