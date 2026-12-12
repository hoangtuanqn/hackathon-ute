import type { User } from '@/types/auth';
import { http } from '@/utils/axiosInstance';

export const googleLoginRequest = (idToken: string) => http.post<{ user: User }>('/auth/google', { idToken }).then((r) => r.data.user);
export const meRequest = () => http.get<{ user: User }>('/auth/me').then((r) => r.data.user);
export const logoutRequest = () => http.post('/auth/logout');
