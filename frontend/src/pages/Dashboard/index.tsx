import Button from '@/components/ui/Button';
import { logout } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';

// Skeleton: real stats arrive with the audit events API.
export default function Dashboard() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-ink">Welcome, {user?.name}</h1>
        <Button size="md" variant="outline" onClick={() => void dispatch(logout())}>Sign out</Button>
      </div>
    </div>
  );
}
