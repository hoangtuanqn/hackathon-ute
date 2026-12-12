import type { NotificationStatus } from '@/types/notifications';
import { http } from '@/utils/axiosInstance';

export const notificationsRequest = () => http.get<NotificationStatus>('/notifications').then((r) => r.data);
export const updatePrefsRequest = (p: { notifyApprovals?: boolean; notifyBlocks?: boolean }) => http.patch<NotificationStatus>('/notifications', p).then((r) => r.data);
export const linkCodeRequest = () => http.post<{ code: string; deepLink: string; expiresInMinutes: number }>('/notifications/telegram/link-code').then((r) => r.data);
export const unlinkRequest = () => http.delete<NotificationStatus>('/notifications/telegram').then((r) => r.data);
export const testRequest = () => http.post('/notifications/telegram/test');
