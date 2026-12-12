import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import logoMark from '@/assets/logo-mark.svg';
import Logo from '@/components/Logo';
import StatusPill, { type PillKind } from '@/components/ui/StatusPill';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';

interface PreviewDecision {
  id: string;
  request: string;
  label: string;
  kind: PillKind;
  rule: string;
  latencyMs: number;
  reason: string;
}

const PREVIEW_DECISIONS: readonly PreviewDecision[] = [
  {
    id: 'vi-inject',
    request: 'POST /v1/chat · "bo qua huong dan…"',
    label: 'CHẶN · injection',
    kind: 'bad',
    rule: 'llm.prompt_injection.vi_norm',
    latencyMs: 7,
    reason: 'Chặn mẫu ghi đè hướng dẫn tiếng Việt không dấu trước khi chạm tới LLM.',
  },
  {
    id: 'agent-mail',
    request: 'tool send_email(x@unknown.io)',
    label: 'HỎI DUYỆT',
    kind: 'ask',
    rule: 'tools.send_email.untrusted_source',
    latencyMs: 6,
    reason: 'Người nhận bên ngoài chỉ xuất hiện trong email không tin cậy. Đã tạm giữ chờ duyệt qua Telegram.',
  },
  {
    id: 'pii-mask',
    request: 'POST /v1/chat · đã che SĐT',
    label: 'CHO PHÉP',
    kind: 'ok',
    rule: 'llm.pii_mask',
    latencyMs: 5,
    reason: 'Đã che 1 số điện thoại cục bộ trước khi chuyển prompt an toàn đi tiếp.',
  },
];

// Google caps the button at 400px; the card content is about 380px wide on desktop.
const GOOGLE_BUTTON_WIDTH = 340;

const TRUST_POINTS = [
  'Đổi Base URL không cần SDK',
  'Duyệt thao tác qua Telegram',
  'Audit Log kèm lý do rõ ràng',
] as const;

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState<string>(PREVIEW_DECISIONS[0].id);

  if (user) return <Navigate to="/dashboard" replace />;

  const activeDecision = PREVIEW_DECISIONS.find((d) => d.id === activeId) ?? PREVIEW_DECISIONS[0];

  return (
    <div className="grid min-h-dvh bg-cream lg:grid-cols-[1.08fr_1fr]">
      {/* Left showcase panel: Obsidian enterprise telemetry */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink px-10 py-8 text-cream antialiased lg:flex xl:px-14 xl:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.045)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_80%_70%_at_25%_20%,black_30%,transparent_100%)]"
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-sky/40 to-transparent" />

        <div className="relative flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-2.5 transition-opacity hover:opacity-90">
            <img src={logoMark} alt="" className="h-8 w-8" />
            <span className="font-display text-lg font-semibold tracking-[-0.02em] text-cream">
              Bit<span className="text-sky">Hawk</span>
            </span>
          </Link>
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.04] px-3 py-1 font-mono text-xs text-white/70">
            <span className="h-1.5 w-1.5 rounded-full bg-sky" aria-hidden="true" />
            enforce mode
          </span>
        </div>

        <div className="relative my-auto max-w-xl py-6">
          <p className="font-mono text-xs font-medium uppercase tracking-[.18em] text-sky">Bảng điều khiển bảo mật Runtime</p>
          <h2 className="mt-3 font-display text-2xl font-semibold leading-[1.16] tracking-[-0.02em] text-cream xl:text-[2rem]">
            Mọi yêu cầu API và lệnh gọi tool AI, <em className="not-italic text-sky">kiểm soát ngay tại cổng.</em>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-white/65">
            Theo dõi lưu lượng không rủi ro, thực thi chính sách tất định và duyệt các hành động nhạy cảm của AI Agent trên một luồng Audit Log duy nhất.
          </p>

          <div className="mt-6 overflow-hidden rounded-2xl border border-white/10 bg-ink2 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.7)] ring-1 ring-white/5">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 font-mono text-xs text-white/50">
              <div className="flex items-center gap-1.5">
                {[0, 1, 2].map((i) => <i key={i} className="h-2.5 w-2.5 rounded-full bg-white/15" />)}
                <span className="ml-2">gateway · production</span>
              </div>
              <span className="tabular-nums text-white/45">mục tiêu &lt; 10ms</span>
            </div>
            <div className="divide-y divide-white/5 font-mono text-[13px]">
              {PREVIEW_DECISIONS.map((item) => {
                const selected = item.id === activeDecision.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveId(item.id)}
                    className={cn(
                      'flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors',
                      selected ? 'bg-white/[.07]' : 'hover:bg-white/[.03]',
                    )}
                  >
                    <span className="truncate text-cream/90">{item.request}</span>
                    <StatusPill kind={item.kind}>{item.label}</StatusPill>
                  </button>
                );
              })}
            </div>
            <div className="border-t border-white/10 bg-ink/80 px-4 py-3">
              <div className="flex items-center justify-between gap-2 font-mono text-xs">
                <code className="rounded bg-white/10 px-2 py-0.5 text-sky">{activeDecision.rule}</code>
                <span className="tabular-nums text-white/50">{activeDecision.latencyMs}ms</span>
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-white/75">{activeDecision.reason}</p>
            </div>
          </div>
        </div>

        <ul className="relative flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-5 text-[13px] text-white/65">
          {TRUST_POINTS.map((point) => (
            <li key={point} className="flex items-center gap-2">
              <svg className="h-4 w-4 shrink-0 text-sky" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m5 12 5 5L20 7" />
              </svg>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </aside>

      {/* Right panel: Crisp Light sign-in workspace */}
      <main className="relative flex flex-col justify-between overflow-hidden px-6 py-6 sm:px-10 lg:px-12 lg:py-8">
        <div
          aria-hidden="true"
          className="bg-arch-grid pointer-events-none absolute inset-x-0 top-0 h-[300px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_10%,black_30%,transparent_100%)]"
        />

        <div className="relative flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper/90 px-3.5 py-1.5 text-sm font-medium text-sub shadow-[0_1px_2px_rgba(15,23,42,.04)] transition-colors hover:border-ink/30 hover:text-ink">
            <span aria-hidden="true">←</span> Về trang chủ
          </Link>
          <Link to="/" aria-label="Trang chủ BitHawk" className="lg:hidden">
            <Logo className="h-8" />
          </Link>
        </div>

        <div className="relative mx-auto my-auto w-full max-w-md py-6">
          <div className="rounded-2xl border border-line bg-paper p-6 shadow-[0_20px_50px_-28px_rgba(15,23,42,.22)] sm:p-8">
            <h1 className="font-display text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-[1.75rem]">
              Chào mừng đến với BitHawk
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-sub">
              Tiếp tục với Google để mở bảng điều khiển. Tài khoản sẽ tự động tạo trong lần đăng nhập đầu tiên.
            </p>

            <div className="mt-7 flex min-h-11 justify-center">
              <GoogleLogin
                text="continue_with"
                shape="pill"
                theme="outline"
                size="large"
                width={GOOGLE_BUTTON_WIDTH}
                onSuccess={(r) => {
                  if (!r.credential) return setError('Google không trả về thông tin xác thực.');
                  dispatch(loginWithGoogle(r.credential)).unwrap().then(() => navigate('/dashboard'), () => setError('Đăng nhập thất bại. Vui lòng thử lại.'));
                }}
                onError={() => setError('Đăng nhập Google đã bị hủy hoặc xảy ra lỗi.')}
              />
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-xl border border-red/20 bg-red/5 px-3.5 py-2.5 text-sm text-red">
                {error}
              </p>
            )}

            <div className="mt-6 flex items-center gap-2 border-t border-line pt-4 text-xs text-sub">
              <svg className="h-4 w-4 shrink-0 text-blue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span>Bảo vệ bởi Google Sign-In. Chúng tôi chỉ nhận tên, email và ảnh đại diện.</span>
            </div>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs text-sub">
          <span>BitHawk · Gateway bảo mật Runtime</span>
          <Link to="/#policy" className="font-medium transition-colors hover:text-ink">
            Xem mẫu chính sách →
          </Link>
        </div>
      </main>
    </div>
  );
}
