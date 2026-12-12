import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import Logo from '@/components/Logo';
import { loginWithGoogle } from '@/features/auth/authSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';

export default function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((s) => s.auth.user);
  const [error, setError] = useState('');
  if (user) return <Navigate to="/dashboard" replace />;

  return (
    <div className="grid min-h-screen place-items-center bg-cream px-6">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-line bg-paper p-8 text-center shadow-[0_12px_36px_-20px_rgba(15,23,42,.18)]">
          <Logo className="mx-auto" />
          <h1 className="mt-6 font-display text-2xl font-semibold tracking-[-0.015em] text-ink">Sign in to BitHawk</h1>
          <p className="mt-2 text-[15px] text-sub">New here? Your account is created on first sign-in.</p>
          <div className="mt-6 flex justify-center">
            <GoogleLogin
              onSuccess={(r) => {
                if (!r.credential) return setError('Google did not return a credential.');
                dispatch(loginWithGoogle(r.credential)).unwrap().then(() => navigate('/dashboard'), () => setError('Sign-in failed. Please try again.'));
              }}
              onError={() => setError('Google sign-in was cancelled or failed.')}
            />
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-red">{error}</p>}
        </div>
        <div className="mt-5 text-center">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-sub transition-colors hover:text-ink">
            <span aria-hidden="true">←</span> Back to home
          </Link>
        </div>
      </div>
    </div>
  );
}
