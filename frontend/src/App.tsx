import { useEffect } from 'react';
import { Route, Routes } from 'react-router';
import { fetchMe } from '@/features/auth/authSlice';
import { useAppDispatch } from '@/hooks/useRedux';
import MainLayout from '@/layout/MainLayout';
import RequireAuth from '@/layout/RequireAuth';
import Dashboard from '@/pages/Dashboard';
import Home from '@/pages/Home';
import Login from '@/pages/Login';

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
        <Route path="dashboard" element={<Dashboard />} />
      </Route>
    </Routes>
  );
}
