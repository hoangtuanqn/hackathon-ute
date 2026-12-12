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
    heading: '',
    items: [
      { to: '/dashboard', label: 'Tổng quan', icon: 'dashboard' },
      { to: '/playground', label: 'Thử nghiệm', icon: 'playground' },
      { to: '/activity', label: 'Hoạt động', icon: 'activity' },
      { to: '/risk-check', label: 'Quét rủi ro', icon: 'risk' },
      { to: '/guard', label: 'Bảo vệ API', icon: 'lock' },
      { to: '/docs', label: 'Tài liệu', icon: 'docs' },
    ],
  },
  {
    heading: 'Tài khoản',
    items: [
      { to: '/billing', label: 'Thanh toán', icon: 'billing' },
      { to: '/settings', label: 'Cài đặt', icon: 'settings' },
    ],
  },
];

function PlanCard({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const { data: acc, status } = useAppSelector((s) => s.account);
  if (status === 'error' && !acc) {
    return (
      <div className="px-2 text-xs text-sub">
        <p>Không tải được thông tin gói.</p>
        <button
          type="button"
          onClick={() => void dispatch(fetchAccount())}
          className="mt-2 font-semibold text-blue hover:underline"
        >
          Thử lại
        </button>
      </div>
    );
  }
  if (!acc) return <div className="h-16 animate-pulse rounded-md bg-ink/5" aria-hidden="true" />;
  const { plan, runsThisMonth, balanceCents } = acc;
  return (
    <div className="px-2 text-xs text-sub">
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-ink">Gói {plan.name}</span>
        <span className="font-mono tabular-nums">{usd(balanceCents)}</span>
      </div>
      <div className="mt-2"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Lượt chạy đã dùng trong tháng" /></div>
      <p className="mt-1.5 tabular-nums">{runsThisMonth.toLocaleString('vi-VN')} / {plan.runsPerMonth.toLocaleString('vi-VN')} lượt tháng này</p>
      {plan.id === 'starter' && (
        <Link to="/billing" onClick={onNavigate} className="mt-2.5 block rounded-md border border-line bg-paper py-1.5 text-center font-medium text-ink hover:border-ink/30">Nâng cấp lên Team</Link>
      )}
    </div>
  );
}

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <Link to="/dashboard" onClick={onNavigate} className="flex h-9 items-center px-2" aria-label="Tổng quan BitHawk"><Logo className="h-7" /></Link>

      <nav className="flex-1 space-y-5 overflow-y-auto" aria-label="Menu chính">
        {NAV.map((g) => (
          <div key={g.heading}>
            {g.heading && <p className="mb-1 px-2 text-xs text-sub">{g.heading}</p>}
            <ul className="space-y-px">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex h-8 items-center gap-2.5 rounded-md border border-transparent px-2 text-[13px]',
                        isActive ? 'border-line bg-paper font-medium text-ink' : 'text-sub hover:bg-ink/5 hover:text-ink',
                      )
                    }
                  >
                    <Icon name={i.icon} className="h-4 w-4" />
                    {i.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <PlanCard onNavigate={onNavigate} />

      <div className="flex items-center gap-2.5 border-t border-line px-2 pt-3">
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-7 w-7 rounded-full" />
        ) : (
          <span className="grid h-7 w-7 place-items-center rounded-full bg-ink text-xs font-medium text-paper">{(user?.name || '?').slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p title={user?.name} className="truncate text-[13px] font-medium text-ink">{user?.name}</p>
          <p title={user?.email} className="truncate text-xs text-sub">{user?.email}</p>
        </div>
        <button type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={() => void dispatch(logout())} className="rounded-md p-1.5 text-sub hover:bg-ink/5 hover:text-ink">
          <Icon name="logout" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
