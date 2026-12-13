import type { BenchmarkReport, DashboardEvent, EvalReport, ProbeInput, ProbeResult, Summary } from '@/types/dashboard';
import { http } from '@/utils/axiosInstance';

export const summaryRequest = () => http.get<Summary>('/dashboard/summary').then((r) => r.data);
export const evalRequest = () => http.get<{ report: EvalReport | null }>('/dashboard/eval').then((r) => r.data.report);
export const runLiveEvalRequest = () => http.post<{ report: BenchmarkReport }>('/dashboard/eval/run').then((r) => r.data.report);
export const probeShieldRequest = (body: ProbeInput) => http.post<{ result: ProbeResult }>('/dashboard/eval/probe', body).then((r) => r.data.result);
export const eventsRequest = (page: number, limit = 10, decision?: string) =>
  http.get<{ items: DashboardEvent[]; page: number; total: number }>('/dashboard/events', { params: { page, limit, decision } }).then((r) => r.data);
