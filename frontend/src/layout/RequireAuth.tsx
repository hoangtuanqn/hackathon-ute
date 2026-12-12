import { Navigate, Outlet } from 'react-router';
import { useAppSelector } from '@/hooks/useRedux';

export default function RequireAuth() {
  const { user, status } = useAppSelector((s) => s.auth);
  if (status === 'loading') {
    return (
      <div className="grid min-h-dvh place-items-center bg-cream text-sub" role="status" aria-live="polite">
        <div className="flex items-center gap-2.5 text-sm">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-blue" aria-hidden="true" />
          <span>Đang kiểm tra phiên đăng nhập…</span>
        </div>
      </div>
    );
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
