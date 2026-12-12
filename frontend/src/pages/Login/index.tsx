import { GoogleLogin } from '@react-oauth/google';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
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
      <div className="w-full max-w-sm rounded-2xl border border-line bg-paper p-8 text-center">
        <Logo className="mx-auto" />
        <h1 className="mt-6 text-xl font-semibold text-ink">Sign in to BitHawk</h1>
        <p className="mt-2 text-sm text-sub">New here? Your account is created on first sign-in.</p>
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
    </div>
  );
}
