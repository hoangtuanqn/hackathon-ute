import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Logo from '@/components/Logo';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import LiveConsole from '@/pages/Home/sections/LiveConsole';

// Google caps the button at 400px; 320 also fits a 360px phone.
const GOOGLE_BUTTON_WIDTH = 320;

const TRUST_POINTS = [
  ['1 dòng', 'Chỉ đổi base URL, không cần SDK'],
  ['Telegram', 'Người duyệt hành động rủi ro'],
  ['100%', 'Quyết định có lý do dễ hiểu'],
] as const;

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip bg-cream">
      <div
        aria-hidden="true"
        className="bg-arch-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_18%,black_40%,transparent_100%)]"
      />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-6 py-4">
        <Link to="/" aria-label="Trang chủ BitHawk"><Logo className="h-9" /></Link>
        <Link to="/" className="text-sm font-medium text-sub transition-colors hover:text-ink"><span aria-hidden="true">←</span> Về trang chủ</Link>
      </header>

      <main className="relative mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-6 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="animate-rise">
          <p className="font-mono text-[13px] font-medium uppercase tracking-[.14em] text-blue">§ Đăng nhập</p>
          <h1 className="mt-4 text-balance font-display text-4xl font-semibold leading-[1.24] tracking-[-0.01em] sm:text-5xl">
            Vào bảng điều khiển <em className="not-italic text-blue">của bạn.</em>
          </h1>
          <p className="mt-4 text-[17px] leading-relaxed text-sub">
            Tiếp tục với Google. Tài khoản được tạo tự động ở lần đăng nhập đầu tiên.
          </p>

          <div className="mt-8 flex min-h-11">
            <GoogleLogin
              text="continue_with"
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
          <p className="mt-4 text-[13px] text-sub">Chúng tôi chỉ nhận tên, email và ảnh đại diện của bạn.</p>

          <dl className="mt-10 grid grid-cols-3 divide-x divide-line border-t border-line pt-6">
            {TRUST_POINTS.map(([value, label]) => (
              <div key={value} className="flex flex-col-reverse justify-end px-4 first:pl-0">
                <dt className="mt-1 text-[13px] leading-snug text-sub">{label}</dt>
                <dd className="font-display text-2xl font-semibold tracking-[-0.01em] text-ink">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <LiveConsole className="mt-0 w-full min-w-0" />
      </main>
    </div>
  );
}
