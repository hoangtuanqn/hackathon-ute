import type { GuardApi, GuardDemoKit, GuardLog, GuardRoute, GuardSample } from '@/types/guard';
import { http } from '@/utils/axiosInstance';

export const guardDemoRequest = () => http.get<GuardDemoKit>('/guard/demo').then((r) => r.data);
export const guardApisRequest = () => http.get<GuardApi[]>('/guard/apis').then((r) => r.data);
export const createGuardApiRequest = (b: { name: string; baseUrl: string; jwtSecret?: string; samples: GuardSample[] }) =>
  http.post<GuardApi & { apiKey: string }>('/guard/apis', b).then((r) => r.data);
export const saveGuardRoutesRequest = (id: string, routes: GuardRoute[]) => http.put(`/guard/apis/${id}/routes`, { routes });
export const removeGuardApiRequest = (id: string) => http.delete(`/guard/apis/${id}`);
export const guardLogsRequest = (id: string) => http.get<GuardLog[]>(`/guard/apis/${id}/logs`).then((r) => r.data);

export interface Attempt { method: string; path: string; token: string; body?: unknown }

/** Sends one request and returns whatever came back, errors included, so it can be shown. */
export const tryRequest = (a: Attempt, apiKey?: string) =>
  http
    .request<unknown>({
      method: a.method,
      url: `${apiKey ? '/guard/proxy' : '/demo-shop'}${a.path}`,
      data: a.body,
      headers: { Authorization: `Bearer ${a.token}`, ...(apiKey && { 'x-guard-key': apiKey }) },
      validateStatus: () => true,
    })
    .then((r) => ({ status: r.status, data: r.data }));
