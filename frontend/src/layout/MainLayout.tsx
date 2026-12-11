import { Outlet } from 'react-router';

export default function MainLayout() {
  return (
    <main className="mx-auto max-w-3xl p-6">
      <Outlet />
    </main>
  );
}
