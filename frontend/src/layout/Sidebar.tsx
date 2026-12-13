import { Link, NavLink } from 'react-router';
import Logo from '@/components/Logo';
import ColorIcon, { type ColorIconName } from '@/components/ui/ColorIcon';
import Icon from '@/components/ui/Icon';
import ProgressBar from '@/components/ui/ProgressBar';
import { fetchAccount } from '@/features/account/accountSlice';
import { logout } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';

const NAV: { heading: string; items: { to: string; label: string; icon: ColorIconName }[] }[] = [
  {
    heading: 'Chức năng',
    items: [
      { to: '/dashboard', label: 'Tổng quan', icon: 'dashboard' },
      { to: '/playground', label: 'Thử nghiệm', icon: 'playground' },
      { to: '/activity', label: 'Hoạt động', icon: 'activity' },
      { to: '/risk-check', label: 'Quét rủi ro', icon: 'risk' },
      { to: '/benchmark', label: 'Kiểm chứng', icon: 'benchmark' },
      { to: '/docs', label: 'Tài liệu', icon: 'docs' },
    ],
  },
  {
    heading: 'Tài khoản',
    items: [
      { to: '/api-keys', label: 'API Keys', icon: 'key' },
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
      <div className="rounded-xl border border-line bg-cream p-3.5 text-xs text-sub">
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
  if (!acc) return <div className="h-28 animate-pulse rounded-xl bg-ink/5" aria-hidden="true" />;
  const { plan, runsThisMonth, planExpiresAt } = acc;
  return (
    <div className="rounded-xl border border-blue/15 bg-blue/5 p-3.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-ink">Gói {plan.name}</span>
        {planExpiresAt && <span className="text-xs tabular-nums text-sub">đến {new Date(planExpiresAt).toLocaleDateString('vi-VN')}</span>}
      </div>
      <p className="mt-2 text-[13px] tabular-nums text-sub">{runsThisMonth.toLocaleString('vi-VN')} / {plan.runsPerMonth.toLocaleString('vi-VN')} lượt chạy trong tháng</p>
      <div className="mt-1.5"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Lượt chạy đã dùng trong tháng" /></div>
      {plan.id === 'starter' && (
        <Link to="/billing" onClick={onNavigate} className="mt-3 block rounded-full bg-blue px-3 py-1.5 text-center text-xs font-semibold text-white transition-colors hover:bg-ink">Nâng cấp lên Team</Link>
      )}
    </div>
  );
}

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="flex h-full flex-col gap-4 p-4">
      <Link to="/dashboard" onClick={onNavigate} className="px-2 pt-1" aria-label="Tổng quan BitHawk"><Logo /></Link>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto [scrollbar-color:transparent_transparent] [scrollbar-width:thin] focus-within:[scrollbar-color:var(--color-line)_transparent] hover:[scrollbar-color:var(--color-line)_transparent]" aria-label="Menu chính">
        {NAV.map((g) => (
          <div key={g.heading}>
            <p className="mb-2 px-3 text-xs font-medium text-sub">{g.heading}</p>
            <ul className="space-y-1">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sub transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-blue',
                        isActive && 'bg-blue/8 font-semibold text-blue hover:bg-blue/8 hover:text-blue before:absolute before:inset-y-1.5 before:-left-1 before:w-1 before:rounded-full before:bg-blue',
                      )
                    }
                  >
                    <ColorIcon name={i.icon} />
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
          <span className="grid h-9 w-9 place-items-center rounded-full bg-blue text-sm font-semibold text-white">{(user?.name || '?').slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1">
          <p title={user?.name} className="truncate text-sm font-semibold text-ink">{user?.name}</p>
          <p title={user?.email} className="truncate text-xs text-sub">{user?.email}</p>
        </div>
        <button type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={() => void dispatch(logout())} className="rounded-lg p-2 text-sub transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-blue">
          <Icon name="logout" />
        </button>
      </div>
    </div>
  );
}
