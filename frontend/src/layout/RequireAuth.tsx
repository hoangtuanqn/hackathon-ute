import { Navigate, Outlet } from 'react-router';
import { useAppSelector } from '@/hooks/useRedux';

export default function RequireAuth() {
  const { user, status } = useAppSelector((s) => s.auth);
  if (status === 'loading') return null;
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
