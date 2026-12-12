import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import logoMark from '@/assets/logo-mark.svg';
import Logo from '@/components/Logo';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';

interface PreviewDecision {
  id: string;
  request: string;
  label: string;
  rule: string;
  latencyMs: number;
  reason: string;
}

const PREVIEW_DECISIONS: readonly PreviewDecision[] = [
  {
    id: 'vi-inject',
    request: 'POST /v1/chat · "bo qua huong dan…"',
    label: 'Chặn',
    rule: 'llm.prompt_injection.vi_norm',
    latencyMs: 7,
    reason: 'Đã chặn lệnh ghi đè tiếng Việt không dấu trước khi tới LLM.',
  },
  {
    id: 'agent-mail',
    request: 'tool send_email(x@unknown.io)',
    label: 'Cần duyệt',
    rule: 'tools.send_email.untrusted_source',
    latencyMs: 6,
    reason: 'Người nhận bên ngoài chỉ xuất hiện trong email không tin cậy. Đang chờ duyệt qua Telegram.',
  },
  {
    id: 'pii-mask',
    request: 'POST /v1/chat · phone masked',
    label: 'Cho phép',
    rule: 'llm.pii_mask',
    latencyMs: 5,
    reason: 'Đã che 1 số điện thoại ngay tại chỗ trước khi chuyển prompt đã làm sạch.',
  },
];

// Google caps the button at 400px; the card content is about 380px wide on desktop.
const GOOGLE_BUTTON_WIDTH = 340;

const TRUST_POINTS = [
  'Chỉ đổi base URL, không cần SDK',
  'Người duyệt qua Telegram',
  'Nhật ký kiểm toán dễ hiểu',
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
    <div className="app-shell grid min-h-dvh bg-paper lg:grid-cols-[1.08fr_1fr]">
      {/* Left: what the gateway does, set like a journal page */}
      <aside className="hidden flex-col justify-between gap-8 bg-[#17236b] px-10 py-8 text-white antialiased lg:flex xl:px-14 xl:py-10">
        <Link to="/" className="inline-flex items-center gap-2.5 self-start">
          <img src={logoMark} alt="" className="h-9 w-9" />
          <span className="text-lg font-semibold">Bit<span className="text-sky">Hawk</span></span>
        </Link>

        <div className="max-w-xl">
          <h2 className="text-balance font-serif text-3xl font-semibold leading-[1.25] xl:text-[2.5rem]">
            Mọi request API và lời gọi tool của AI, được kiểm tra ngay tại cổng.
          </h2>
          <p className="mt-4 leading-relaxed text-white/75">
            Theo dõi lưu lượng an toàn, áp chính sách xác định và xem lại các hành động nhạy cảm của agent trong một luồng kiểm toán.
          </p>

          <table className="mt-8 w-full table-fixed border-y-2 border-white/80 text-left text-[13px]">
            <caption className="caption-bottom pt-2 text-left font-serif text-sm text-white/70">
              <strong className="font-semibold text-white">Bảng 1.</strong> Ví dụ quyết định tại cổng. Chọn một dòng để xem lý do.
            </caption>
            <thead className="border-b border-white/50">
              <tr>
                <th className="py-2 font-semibold">Yêu cầu</th>
                <th className="w-24 py-2 text-right font-semibold">Quyết định</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/15">
              {PREVIEW_DECISIONS.map((item) => {
                const selected = item.id === activeDecision.id;
                return (
                  <tr key={item.id} className={cn(selected && 'bg-white/10')}>
                    <td className="p-0">
                      <button type="button" aria-pressed={selected} onClick={() => setActiveId(item.id)} className="block w-full truncate px-2 py-2.5 text-left font-mono hover:underline focus-visible:outline-white">
                        {item.request}
                      </button>
                    </td>
                    <td className={cn('px-2 py-2.5 text-right', selected && 'font-semibold')}>{item.label}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div aria-live="polite" className="mt-5 min-h-20 border-l-2 border-sky pl-4">
            <p className="font-mono text-xs text-sky">{activeDecision.rule} · {activeDecision.latencyMs}ms</p>
            <p className="mt-1.5 text-sm leading-relaxed text-white/85">{activeDecision.reason}</p>
          </div>
        </div>

        <ul className="flex flex-wrap gap-x-6 gap-y-2 border-t border-white/20 pt-5 text-[13px] text-white/75">
          {TRUST_POINTS.map((point, i) => (
            <li key={point}><span className="mr-1.5 font-serif text-sky">{i + 1}.</span>{point}</li>
          ))}
        </ul>
      </aside>

      {/* Right: sign in */}
      <main className="flex flex-col justify-between px-6 py-6 sm:px-10 lg:px-12 lg:py-8">
        <div className="relative flex items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-sub underline-offset-4 hover:text-blue hover:underline">
            <span aria-hidden="true">←</span> Về trang chủ
          </Link>
          <Link to="/" aria-label="Trang chủ BitHawk" className="lg:hidden">
            <Logo className="h-8" />
          </Link>
        </div>

        <div className="relative mx-auto my-auto w-full max-w-md py-6">
          <div className="border-y-[3px] border-double border-ink py-8">
            <h1 className="font-serif text-3xl font-semibold leading-snug text-ink">
              Chào mừng đến với BitHawk
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-sub">
              Tiếp tục với Google để vào bảng điều khiển. Tài khoản được tạo tự động ở lần đăng nhập đầu tiên.
            </p>

            <div className="mt-7 flex min-h-11 justify-center">
              <GoogleLogin
                text="continue_with"
                shape="rectangular"
                theme="outline"
                size="large"
                width={GOOGLE_BUTTON_WIDTH}
                onSuccess={(r) => {
                  if (!r.credential) return setError('Google không trả về thông tin xác thực.');
                  dispatch(loginWithGoogle(r.credential)).unwrap().then(() => navigate('/dashboard'), () => setError('Đăng nhập thất bại. Vui lòng thử lại.'));
                }}
                onError={() => setError('Đăng nhập Google đã bị hủy hoặc thất bại.')}
              />
            </div>

            {error && (
              <p role="alert" className="mt-4 rounded-md border border-red/20 bg-red/5 px-3.5 py-2.5 text-sm text-red">
                {error}
              </p>
            )}

            <div className="mt-6 flex items-center gap-2 border-t border-line pt-4 text-xs text-sub">
              <svg className="h-4 w-4 shrink-0 text-blue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span>Đăng nhập bảo mật qua Google. Chúng tôi chỉ nhận tên, email và ảnh đại diện của bạn.</span>
            </div>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center justify-between gap-2 text-xs text-sub">
          <span>BitHawk Runtime Security Gateway</span>
          <Link to="/#policy" className="font-medium transition-colors hover:text-ink">
            Đặc tả chính sách →
          </Link>
        </div>
      </main>
    </div>
  );
}
