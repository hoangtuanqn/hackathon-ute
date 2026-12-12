import { NavLink, Outlet } from 'react-router';
import Logo from '@/components/Logo';
import Button from '@/components/ui/Button';
import { logout } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';

const LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/playground', label: 'Playground' },
];

export default function AppLayout() {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-8">
            <Logo />
            <nav className="flex gap-6 text-sm font-medium" aria-label="App">
              {LINKS.map((l) => (
                <NavLink key={l.to} to={l.to} className={({ isActive }) => cn('py-1 text-sub transition hover:text-ink', isActive && 'text-ink underline decoration-blue decoration-2 underline-offset-8')}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-sub sm:block">{user?.name}</span>
            <Button size="md" variant="outline" onClick={() => void dispatch(logout())}>Sign out</Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8"><Outlet /></main>
    </div>
  );
}
