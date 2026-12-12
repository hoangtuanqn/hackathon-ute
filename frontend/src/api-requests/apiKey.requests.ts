import type { ApiKey, ApiKeyOverview, ApiStats } from '@/types/apiKey';
import { http } from '@/utils/axiosInstance';

export const apiKeysRequest = () => http.get<ApiKeyOverview>('/api-keys').then((r) => r.data);
export const apiStatsRequest = () => http.get<ApiStats>('/api-keys/stats').then((r) => r.data);
export const createApiKeyRequest = (b: { name: string; expiresAt?: string }) => http.post<ApiKey & { key: string }>('/api-keys', b).then((r) => r.data);
export const setApiKeyStatusRequest = (id: string, status: ApiKey['status']) => http.patch(`/api-keys/${id}`, { status });
export const removeApiKeyRequest = (id: string) => http.delete(`/api-keys/${id}`);
