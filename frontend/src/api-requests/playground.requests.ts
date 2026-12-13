import type { InboxEmail, PiiProvider, Run, RunOptions, SandboxConfig } from '@/types/playground';
import { http } from '@/utils/axiosInstance';

export const createRunRequest = (prompt: string, shieldOn: boolean, detector: PiiProvider, opts?: RunOptions) =>
  http.post<{ id: string }>('/playground/runs', { prompt, shieldOn, detector, ...opts }).then((r) => r.data.id);
export const getRunRequest = (id: string) => http.get<Run>(`/playground/runs/${id}`).then((r) => r.data);
export const decideRequest = (eventId: string, decision: 'approve' | 'reject', argsHash?: string) =>
  http.post(`/playground/approvals/${eventId}`, { decision, ...(argsHash ? { argsHash } : {}) });
export const getInboxRequest = () => http.get<InboxEmail[]>('/playground/inbox').then((r) => r.data);
export const getSandboxRequest = () => http.get<SandboxConfig>('/playground/sandbox').then((r) => r.data);
