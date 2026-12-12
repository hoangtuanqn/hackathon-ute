import { Link, NavLink } from 'react-router';
import Logo from '@/components/Logo';
import Icon, { type IconName } from '@/components/ui/Icon';
import ProgressBar from '@/components/ui/ProgressBar';
import { fetchAccount } from '@/features/account/accountSlice';
import { logout } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import { usd } from '@/lib/format';

const NAV: { heading: string; items: { to: string; label: string; icon: IconName }[] }[] = [
  {
    heading: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
      { to: '/playground', label: 'Playground', icon: 'playground' },
      { to: '/activity', label: 'Activity', icon: 'activity' },
      { to: '/docs', label: 'Docs', icon: 'docs' },
    ],
  },
  {
    heading: 'Account',
    items: [
      { to: '/billing', label: 'Billing', icon: 'billing' },
      { to: '/settings', label: 'Settings', icon: 'settings' },
    ],
  },
];

function PlanCard({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const { data: acc, status } = useAppSelector((s) => s.account);
  if (status === 'error' && !acc) {
    return (
      <div className="rounded-xl border border-line bg-cream p-3.5 text-xs text-sub">
        <p>Could not load plan info.</p>
        <button
          type="button"
          onClick={() => void dispatch(fetchAccount())}
          className="mt-2 font-semibold text-blue hover:underline"
        >
          Retry
        </button>
      </div>
    );
  }
  if (!acc) return <div className="h-28 animate-pulse rounded-xl bg-ink/5" aria-hidden="true" />;
  const { plan, runsThisMonth, balanceCents } = acc;
  return (
    <div className="rounded-xl border border-line bg-cream p-3.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-ink">{plan.name} plan</span>
        <span className="font-mono text-xs tabular-nums text-sub">{usd(balanceCents)}</span>
      </div>
      <p className="mt-2 text-xs tabular-nums text-sub">{runsThisMonth.toLocaleString()} / {plan.runsPerMonth.toLocaleString()} runs this month</p>
      <div className="mt-1.5"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Runs used this month" /></div>
      {plan.id === 'starter' && (
        <Link to="/billing" onClick={onNavigate} className="mt-3 block rounded-full bg-ink px-3 py-1.5 text-center text-xs font-semibold text-cream transition hover:bg-blue">Upgrade to Team</Link>
      )}
    </div>
  );
}

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link to="/dashboard" onClick={onNavigate} className="px-2 pt-1" aria-label="BitHawk dashboard"><Logo /></Link>

      <nav className="flex-1 space-y-6 overflow-y-auto" aria-label="Main">
        {NAV.map((g) => (
          <div key={g.heading}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-sub">{g.heading}</p>
            <ul className="space-y-1">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sub transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-blue',
                        isActive && 'bg-ink/5 text-ink before:absolute before:inset-y-1.5 before:-left-1 before:w-1 before:rounded-full before:bg-blue',
                      )
                    }
                  >
                    <Icon name={i.icon} />
                    {i.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <PlanCard onNavigate={onNavigate} />

      <div className="flex items-center gap-3 border-t border-line pt-4">
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full" />
        ) : (
          <span className="grid h-9 w-9 place-items-center rounded-full bg-ink text-sm font-semibold text-cream">{(user?.name || '?').slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{user?.name}</p>
          <p className="truncate text-xs text-sub">{user?.email}</p>
        </div>
        <button type="button" aria-label="Sign out" title="Sign out" onClick={() => void dispatch(logout())} className="rounded-lg p-2 text-sub transition hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-blue">
          <Icon name="logout" />
        </button>
      </div>
    </div>
  );
}
