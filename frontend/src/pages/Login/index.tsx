import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import logoMark from '@/assets/logo-mark.svg';
import StatusPill, { type PillKind } from '@/components/ui/StatusPill';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';

const DECISIONS: readonly { request: string; label: string; kind: PillKind }[] = [
  { request: 'POST /v1/chat', label: 'CHẶN', kind: 'bad' },
  { request: 'tool send_email()', label: 'CẦN DUYỆT', kind: 'ask' },
  { request: 'GET /v1/orders', label: 'CHO PHÉP', kind: 'ok' },
];

// 280 fits inside the card on a 360px phone.
const GOOGLE_BUTTON_WIDTH = 280;

const rise = (delay: number) => ({ animationDelay: `${delay}s` });

function Glow({ className }: { className: string }) {
  return <div aria-hidden="true" className={cn('animate-drift pointer-events-none absolute rounded-full blur-[90px]', className)} />;
}

/** Left half: the gateway deciding on sample traffic, one request after another. */
function Showcase() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);

  return (
    <aside className="relative hidden flex-col justify-center gap-10 overflow-hidden bg-ink px-10 py-8 text-cream antialiased lg:flex xl:px-14 xl:py-10">
      <Glow className="-left-32 -top-32 h-[30rem] w-[30rem] bg-blue/55" />
      <Glow className="-bottom-40 right-[-6rem] h-[26rem] w-[26rem] bg-blue/35 [animation-delay:-7s] [animation-direction:alternate-reverse]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_80%_70%_at_30%_30%,black_20%,transparent_100%)]" />

      <Link to="/" className="animate-rise relative inline-flex items-center gap-2.5 self-start">
        <img src={logoMark} alt="" className="h-9 w-9" />
        <span className="font-display text-lg font-semibold tracking-[-0.02em]">Bit<span className="text-sky">Hawk</span></span>
      </Link>

      <div className="relative w-full max-w-xl">
        <h2 style={rise(.06)} className="animate-rise text-balance font-display text-3xl font-semibold leading-[1.25] tracking-[-0.015em] xl:text-[2.25rem]">
          Mọi lời gọi AI, <span className="bg-gradient-to-r from-sky to-white bg-clip-text text-transparent">kiểm tra tại cổng.</span>
        </h2>

        {/* hovering or focusing the list pauses the cycle */}
        <div style={rise(.14)} className="animate-rise group mt-8 rounded-2xl border border-white/10 bg-white/[.04] p-2 pt-0 shadow-[0_30px_70px_-30px_rgba(0,0,0,.8)] backdrop-blur-md">
          <div className="-mx-2 mb-2 flex items-center border-b border-white/10 px-4 py-3 font-mono text-xs text-white/55">
            <span className="flex items-center gap-1.5">
              {[0, 1, 2].map((i) => <i key={i} className="h-2.5 w-2.5 rounded-full bg-white/15" />)}
              <span className="ml-2">gateway · production</span>
            </span>
          </div>
          {DECISIONS.map((item, i) => (
            <button
              key={item.request}
              type="button"
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={cn('relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-xl px-4 py-3 text-left font-mono text-[13px] transition-all duration-500', i === active ? 'bg-white/10' : 'opacity-55 hover:opacity-100')}
            >
              <span className="truncate">{item.request}</span>
              <StatusPill kind={item.kind}>{item.label}</StatusPill>
              {i === active && !reduce && (
                <span aria-hidden="true" onAnimationEnd={() => setActive((i + 1) % DECISIONS.length)} className="animate-fill absolute inset-x-4 bottom-0 h-0.5 origin-left bg-gradient-to-r from-blue to-sky group-focus-within:[animation-play-state:paused] group-hover:[animation-play-state:paused]" />
              )}
            </button>
          ))}
        </div>
      </div>

    </aside>
  );
}

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="grid min-h-dvh bg-cream lg:grid-cols-2">
      <Showcase />

      <div className="relative flex flex-col items-center justify-center overflow-hidden px-4 py-10">
        <div aria-hidden="true" className="bg-arch-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black_30%,transparent_100%)]" />
        <Glow className="right-[-4rem] top-[10%] h-[22rem] w-[22rem] bg-blue/15" />
        <Glow className="bottom-[6%] left-[-4rem] h-[20rem] w-[20rem] bg-sky/30 [animation-delay:-7s] [animation-direction:alternate-reverse]" />

        {/* the 1.5px rim is a rotating gradient peeking out around the card */}
        <main style={rise(.1)} className="animate-rise relative w-full max-w-[400px] overflow-hidden rounded-2xl bg-line p-[1.5px] shadow-[0_30px_70px_-34px_rgba(38,64,200,.45)]">
          <div aria-hidden="true" className="animate-beam absolute -inset-1/2 bg-[conic-gradient(from_0deg,transparent_0_70%,var(--color-sky)_85%,var(--color-blue)_95%,transparent)]" />
          <div className="relative rounded-[calc(1rem-1.5px)] bg-paper px-6 py-10 text-center sm:px-10">
            <Link to="/" aria-label="Trang chủ BitHawk" className="relative mx-auto grid h-20 w-20 place-items-center">
              {[0, 1.2].map((delay) => <span key={delay} aria-hidden="true" style={rise(delay)} className="absolute inset-1 animate-ping rounded-full border border-blue/30 [animation-duration:2.4s]" />)}
              <span aria-hidden="true" className="absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(38,64,200,.14),transparent_70%)]" />
              <img src={logoMark} alt="" className="animate-float relative h-14 w-14 drop-shadow-[0_10px_14px_rgba(38,64,200,.3)]" />
            </Link>
            <h1 style={rise(.18)} className="animate-rise mt-5 font-display text-2xl font-semibold tracking-[-0.01em] text-ink">Đăng nhập <span className="text-blue">BitHawk</span></h1>
            <div style={rise(.3)} className="animate-rise mt-8 flex min-h-11 justify-center transition-transform duration-200 hover:-translate-y-0.5">
              <GoogleLogin
                text="signin_with"
                shape="pill"
                theme="filled_black"
                size="large"
                width={GOOGLE_BUTTON_WIDTH}
                onSuccess={(r) => {
                  if (!r.credential) return setError('Google không trả về thông tin xác thực.');
                  dispatch(loginWithGoogle(r.credential)).unwrap().then(() => navigate('/dashboard'), () => setError('Đăng nhập thất bại. Vui lòng thử lại.'));
                }}
                onError={() => setError('Đăng nhập Google đã bị hủy hoặc thất bại.')}
              />
            </div>
            {error && <p role="alert" className="mt-4 rounded-xl border border-red/20 bg-red/5 px-3.5 py-2.5 text-sm text-red">{error}</p>}
            <p style={rise(.36)} className="animate-rise mt-4 text-[13px] text-sub">Chỉ lấy tên, email và ảnh đại diện.</p>
          </div>
        </main>

        <Link to="/" className="relative mt-6 text-sm font-medium text-sub transition-colors hover:text-ink"><span aria-hidden="true">←</span> Trang chủ</Link>
      </div>
    </div>
  );
}
