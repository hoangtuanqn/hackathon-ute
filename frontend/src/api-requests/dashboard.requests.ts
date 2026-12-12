import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { http } from '@/utils/axiosInstance';

export const summaryRequest = () => http.get<Summary>('/dashboard/summary').then((r) => r.data);
export const evalRequest = () => http.get<{ report: EvalReport | null }>('/dashboard/eval').then((r) => r.data.report);
export const eventsRequest = (page: number, limit = 10, decision?: string) =>
  http.get<{ items: DashboardEvent[]; page: number; total: number }>('/dashboard/events', { params: { page, limit, decision } }).then((r) => r.data);
