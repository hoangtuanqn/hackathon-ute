import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Logo from '@/components/Logo';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';

// 280 fits inside the card on a 360px phone.
const GOOGLE_BUTTON_WIDTH = 280;

const rise = (delay: number) => ({ animationDelay: `${delay}s` });

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-cream px-4 py-10">
      <div
        aria-hidden="true"
        className="bg-arch-grid pointer-events-none absolute inset-x-0 top-0 h-full [mask-image:radial-gradient(ellipse_60%_60%_at_50%_45%,black_30%,transparent_100%)]"
      />
      <div aria-hidden="true" className="animate-drift pointer-events-none absolute left-[12%] top-[8%] h-[26rem] w-[26rem] rounded-full bg-blue/20 blur-[90px]" />
      <div aria-hidden="true" className="animate-drift pointer-events-none absolute bottom-[4%] right-[14%] h-[22rem] w-[22rem] rounded-full bg-sky/30 blur-[90px] [animation-delay:-7s] [animation-direction:alternate-reverse]" />

      {/* the 1.5px rim is a rotating gradient peeking out around the card */}
      <main className="animate-rise relative w-full max-w-[400px] overflow-hidden rounded-2xl bg-line p-[1.5px] shadow-[0_30px_70px_-34px_rgba(38,64,200,.45)]">
        <div aria-hidden="true" className="animate-beam absolute -inset-1/2 bg-[conic-gradient(from_0deg,transparent_0_70%,var(--color-sky)_85%,var(--color-blue)_95%,transparent)]" />
        <div className="relative rounded-[calc(1rem-1.5px)] bg-paper px-6 py-10 text-center sm:px-10">
          <Link to="/" aria-label="Trang chủ BitHawk" className="animate-float inline-block"><Logo className="h-10" /></Link>
          <h1 style={rise(.08)} className="animate-rise mt-8 font-display text-2xl font-semibold tracking-[-0.01em] text-ink">Đăng nhập</h1>
          <p style={rise(.14)} className="animate-rise mt-2 text-[15px] leading-relaxed text-sub">Tài khoản được tạo tự động ở lần đăng nhập đầu tiên.</p>

          <div style={rise(.2)} className="animate-rise mt-8 flex min-h-11 justify-center transition-transform duration-200 hover:-translate-y-0.5">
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
          <p style={rise(.26)} className="animate-rise mt-4 text-[13px] text-sub">Chúng tôi chỉ nhận tên, email và ảnh đại diện của bạn.</p>
        </div>
      </main>

      <Link to="/" className="relative mt-6 text-sm font-medium text-sub transition-colors hover:text-ink"><span aria-hidden="true">←</span> Về trang chủ</Link>
    </div>
  );
}
