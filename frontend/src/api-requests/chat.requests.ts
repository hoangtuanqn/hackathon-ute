import { http } from '@/utils/axiosInstance';

export const chatRequest = (message: string) => http.post<{ reply: string }>('/chat', { message }).then((r) => r.data);
