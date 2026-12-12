import type { DashboardEvent, Summary } from '@/types/dashboard';
import { http } from '@/utils/axiosInstance';

export const summaryRequest = () => http.get<Summary>('/dashboard/summary').then((r) => r.data);
export const eventsRequest = (page: number, limit = 10) =>
  http.get<{ items: DashboardEvent[]; page: number; total: number }>('/dashboard/events', { params: { page, limit } }).then((r) => r.data);
