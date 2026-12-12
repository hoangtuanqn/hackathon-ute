import type { InboxEmail, Run } from '@/types/playground';
import { http } from '@/utils/axiosInstance';

export const createRunRequest = (prompt: string, shieldOn: boolean) => http.post<{ id: string }>('/playground/runs', { prompt, shieldOn }).then((r) => r.data.id);
export const getRunRequest = (id: string) => http.get<Run>(`/playground/runs/${id}`).then((r) => r.data);
export const decideRequest = (eventId: string, decision: 'approve' | 'reject') => http.post(`/playground/approvals/${eventId}`, { decision });
export const getInboxRequest = () => http.get<InboxEmail[]>('/playground/inbox').then((r) => r.data);
