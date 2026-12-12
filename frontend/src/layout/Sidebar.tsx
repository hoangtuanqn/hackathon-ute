import { Link, NavLink } from 'react-router';
import logoMark from '@/assets/logo-mark.svg';
import Icon, { type IconName } from '@/components/ui/Icon';
import ProgressBar from '@/components/ui/ProgressBar';
import { fetchAccount } from '@/features/account/accountSlice';
import { logout } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import { usd } from '@/lib/format';

const NAV: { heading: string; items: { to: string; label: string; icon: IconName }[] }[] = [
  {
    heading: 'Chức năng',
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
      <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 text-xs text-white/70">
        <p>Không tải được thông tin gói.</p>
        <button
          type="button"
          onClick={() => void dispatch(fetchAccount())}
          className="mt-2 font-semibold text-white hover:underline"
        >
          Thử lại
        </button>
      </div>
    );
  }
  if (!acc) return <div className="h-28 animate-pulse rounded-2xl bg-white/10" aria-hidden="true" />;
  const { plan, runsThisMonth, balanceCents } = acc;
  return (
    <div className="rounded-2xl border border-white/15 bg-white/10 p-3.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-white">Gói {plan.name}</span>
        <span className="rounded-full bg-white/15 px-2 py-0.5 font-mono text-xs tabular-nums text-white">{usd(balanceCents)}</span>
      </div>
      <p className="mt-2 text-[13px] tabular-nums text-white/70">{runsThisMonth.toLocaleString('vi-VN')} / {plan.runsPerMonth.toLocaleString('vi-VN')} lượt chạy trong tháng</p>
      <div className="mt-2 rounded-full bg-white/15"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Lượt chạy đã dùng trong tháng" tone="light" /></div>
      {plan.id === 'starter' && (
        <Link to="/billing" onClick={onNavigate} className="mt-3 block rounded-full bg-white px-3 py-2 text-center text-xs font-bold text-blue transition-colors hover:bg-sky hover:text-ink2">Nâng cấp lên Team</Link>
      )}
    </div>
  );
}

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="flex h-full flex-col gap-6 bg-[radial-gradient(120%_50%_at_0%_0%,rgb(147_180_255/.28),transparent),linear-gradient(170deg,#22349c_0%,#17236b_45%,#0e1540_100%)] p-4 [&_:focus-visible]:outline-white">
      <Link to="/dashboard" onClick={onNavigate} className="flex items-center gap-2.5 px-2 pt-1 text-xl font-bold text-white" aria-label="Tổng quan BitHawk">
        <img src={logoMark} alt="" className="h-9 w-9 rounded-xl bg-white p-1" />
        <span>Bit<span className="text-sky">Hawk</span></span>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto" aria-label="Menu chính">
        {NAV.map((g) => (
          <div key={g.heading}>
            <p className="mb-2 px-3 text-xs font-medium text-white/50">{g.heading}</p>
            <ul className="space-y-1">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue',
                        isActive ? 'bg-white font-semibold text-blue shadow-lg shadow-black/20' : 'text-white/75 hover:bg-white/10 hover:text-white',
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

      <div className="flex items-center gap-3 border-t border-white/15 pt-4">
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-9 w-9 rounded-full" />
        ) : (
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-sm font-bold text-blue">{(user?.name || '?').slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1">
          <p title={user?.name} className="truncate text-sm font-semibold text-white">{user?.name}</p>
          <p title={user?.email} className="truncate text-xs text-white/60">{user?.email}</p>
        </div>
        <button type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={() => void dispatch(logout())} className="rounded-lg p-2 text-white/60 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue">
          <Icon name="logout" />
        </button>
      </div>
    </div>
  );
}
