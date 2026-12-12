import { useAppSelector } from '@/hooks/useRedux';

// Skeleton: real stats arrive with the audit events API.
export default function Dashboard() {
  const user = useAppSelector((s) => s.auth.user);
  return <h1 className="text-2xl font-semibold text-ink">Welcome, {user?.name}</h1>;
}
