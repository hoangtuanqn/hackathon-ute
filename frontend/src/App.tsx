import { Route, Routes } from 'react-router';
import MainLayout from '@/layout/MainLayout';
import Home from '@/pages/Home';

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Home />} />
      </Route>
    </Routes>
  );
}
