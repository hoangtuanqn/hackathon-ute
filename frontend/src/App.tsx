import { useEffect } from 'react';
import { Route, Routes } from 'react-router';
import { fetchMe } from '@/features/auth/authSlice';
import { useAppDispatch } from '@/hooks/useRedux';
import MainLayout from '@/layout/MainLayout';
import RequireAuth from '@/layout/RequireAuth';
import AppLayout from '@/layout/AppLayout';
import Billing from '@/pages/Billing';
import Activity from '@/pages/Activity';
import ApiKeys from '@/pages/ApiKeys';
import Settings from '@/pages/Settings';
import Dashboard from '@/pages/Dashboard';
import Docs from '@/pages/Docs';
import RiskCheck from '@/pages/RiskCheck';
import Guard from '@/pages/Guard';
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
          <Route path="activity" element={<Activity />} />
          <Route path="risk-check" element={<RiskCheck />} />
          <Route path="guard" element={<Guard />} />
          <Route path="api-keys" element={<ApiKeys />} />
          <Route path="docs" element={<Docs />} />
          <Route path="docs/api" element={<Docs />} />
          <Route path="billing" element={<Billing />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Route>
    </Routes>
  );
}
