import { useEffect } from 'react';
import { Route, Routes } from 'react-router';
import { fetchMe } from '@/features/auth/authSlice';
import { useAppDispatch } from '@/hooks/useRedux';
import MainLayout from '@/layout/MainLayout';
import RequireAuth from '@/layout/RequireAuth';
import AppLayout from '@/layout/AppLayout';
import Billing from '@/pages/Billing';
import ComingSoon from '@/components/ui/ComingSoon';
import Dashboard from '@/pages/Dashboard';
import Home from '@/pages/Home';
import Login from '@/pages/Login';
import Playground from '@/pages/Playground';

export default function App() {
  const dispatch = useAppDispatch();
  useEffect(() => void dispatch(fetchMe()), [dispatch]);
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
      </Route>
      <Route path="login" element={<Login />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="playground" element={<Playground />} />
          <Route path="activity" element={<ComingSoon title="Activity" />} />
          <Route path="billing" element={<Billing />} />
          <Route path="settings" element={<ComingSoon title="Settings" />} />
        </Route>
      </Route>
    </Routes>
  );
}
