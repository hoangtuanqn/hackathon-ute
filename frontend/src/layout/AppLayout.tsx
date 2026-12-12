import { useEffect, useRef, useState } from 'react';
import { Link, Outlet } from 'react-router';
import Icon from '@/components/ui/Icon';
import Logo from '@/components/Logo';
import { fetchAccount } from '@/features/account/accountSlice';
import { useAppDispatch } from '@/hooks/useRedux';
import Sidebar from './Sidebar';

export default function AppLayout() {
  const dispatch = useAppDispatch();
  const [open, setOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => void dispatch(fetchAccount()), [dispatch]);
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="min-h-screen bg-cream lg:pl-[17rem]">
      {/* desktop: fixed sidebar */}
      <aside className="fixed inset-y-3 left-3 z-40 hidden w-64 overflow-hidden rounded-3xl shadow-[0_24px_48px_-20px_rgb(27_42_122/.55)] lg:block">
        <Sidebar />
      </aside>

      {/* mobile: top bar + drawer */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
        <Link to="/dashboard" aria-label="Tổng quan BitHawk"><Logo className="h-8" /></Link>
        <button type="button" aria-label="Mở menu" aria-expanded={open} onClick={() => setOpen(true)} className="rounded-lg p-2 text-ink transition-colors hover:bg-ink/5"><Icon name="menu" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu điều hướng">
          <button type="button" aria-label="Đóng menu" className="absolute inset-0 bg-ink/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overscroll-contain shadow-xl">
            <button ref={closeBtnRef} type="button" aria-label="Đóng menu" onClick={() => setOpen(false)} className="absolute top-3 right-3 z-10 rounded-lg p-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white"><Icon name="close" /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="relative isolate min-h-screen">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-96 lg:-left-[17rem] bg-[radial-gradient(60%_100%_at_70%_0%,rgb(38_64_200/.10),transparent),radial-gradient(40%_80%_at_10%_0%,rgb(147_180_255/.18),transparent)]" />
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8"><Outlet /></div>
      </main>
    </div>
  );
}
