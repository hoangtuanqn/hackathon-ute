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
      <div className="px-2 text-xs text-white/55">
        <p>Không tải được thông tin gói.</p>
        <button
          type="button"
          onClick={() => void dispatch(fetchAccount())}
          className="mt-2 font-semibold text-sky hover:underline"
        >
          Thử lại
        </button>
      </div>
    );
  }
  if (!acc) return <div className="h-16 animate-pulse rounded-xl bg-white/5" aria-hidden="true" />;
  const { plan, runsThisMonth, balanceCents } = acc;
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-white/55">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold text-white">Gói {plan.name}</span>
        <span className="font-mono tabular-nums">{usd(balanceCents)}</span>
      </div>
      <div className="mt-2 rounded-full bg-white/10"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Lượt chạy đã dùng trong tháng" /></div>
      <p className="mt-1.5 tabular-nums">{runsThisMonth.toLocaleString('vi-VN')} / {plan.runsPerMonth.toLocaleString('vi-VN')} lượt tháng này</p>
      {plan.id === 'starter' && (
        <Link to="/billing" onClick={onNavigate} className="mt-3 block rounded-lg bg-white py-1.5 text-center font-semibold text-ink2 hover:bg-sky">Nâng cấp lên Team</Link>
      )}
    </div>
  );
}

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((s) => s.auth.user);
  return (
    <div className="flex h-full flex-col gap-4 p-3">
      <Link to="/dashboard" onClick={onNavigate} className="flex h-11 items-center gap-2.5 px-2 text-lg font-bold text-white" aria-label="Tổng quan BitHawk">
        <img src={logoMark} alt="" className="h-8 w-8" /><span>Bit<span className="text-sky">Hawk</span></span>
      </Link>

      <nav className="flex-1 space-y-5 overflow-y-auto" aria-label="Menu chính">
        {NAV.map((g) => (
          <div key={g.heading}>
            {g.heading && <p className="mb-1.5 px-2.5 text-xs text-white/40">{g.heading}</p>}
            <ul className="space-y-1">
              {g.items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px]',
                        isActive ? 'bg-white/10 font-semibold text-white [&>svg]:text-sky' : 'text-white/60 hover:bg-white/5 hover:text-white',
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

      <div className="flex items-center gap-2.5 border-t border-white/10 px-2 pt-3">
        {user?.avatarUrl ? (
          <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-8 w-8 rounded-full" />
        ) : (
          <span className="grid h-8 w-8 place-items-center rounded-full bg-blue text-xs font-semibold text-white">{(user?.name || '?').slice(0, 1).toUpperCase()}</span>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p title={user?.name} className="truncate text-[13px] font-semibold text-white">{user?.name}</p>
          <p title={user?.email} className="truncate text-xs text-white/50">{user?.email}</p>
        </div>
        <button type="button" aria-label="Đăng xuất" title="Đăng xuất" onClick={() => void dispatch(logout())} className="rounded-md p-1.5 text-white/50 hover:bg-white/10 hover:text-white">
          <Icon name="logout" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
