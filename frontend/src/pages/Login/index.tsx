import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Logo from '@/components/Logo';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';

// 280 fits inside the card on a 360px phone.
const GOOGLE_BUTTON_WIDTH = 280;

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [error, setError] = useState('');

  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-cream px-4 py-10">
      <div
        aria-hidden="true"
        className="bg-arch-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_18%,black_40%,transparent_100%)]"
      />

      <main className="animate-rise relative w-full max-w-[400px] rounded-2xl border border-line bg-paper px-6 py-10 text-center shadow-[0_24px_60px_-32px_rgba(9,9,11,.25)] sm:px-10">
        <Link to="/" aria-label="Trang chủ BitHawk" className="inline-block"><Logo className="h-10" /></Link>
        <h1 className="mt-8 font-display text-2xl font-semibold tracking-[-0.01em] text-ink">Đăng nhập</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-sub">Tài khoản được tạo tự động ở lần đăng nhập đầu tiên.</p>

        <div className="mt-8 flex min-h-11 justify-center">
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
      </main>

      <Link to="/" className="relative mt-6 text-sm font-medium text-sub transition-colors hover:text-ink"><span aria-hidden="true">←</span> Về trang chủ</Link>
    </div>
  );
}
