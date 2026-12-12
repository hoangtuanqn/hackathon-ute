import { useEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, Outlet } from 'react-router';
import Logo from '@/components/Logo';
import Button from '@/components/ui/Button';
import { NAV_IDS, NAV_LINKS } from '@/constants/landing';
import { useScrolled, useScrollSpy } from '@/hooks/useScrollSpy';
import { cn } from '@/lib/utils';
import type { RootState } from '@/store/store';
import { setMobileNavOpen, toggleMobileNav } from '@/store/uiSlice';
import Footer from './Footer';

/** Updates transform directly via rAF so scroll never triggers React re-renders. */
function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let rafId = 0;
    const update = () => {
      rafId = 0;
      const bar = barRef.current;
      if (!bar) return;
      const max = Math.max(document.documentElement.scrollHeight - innerHeight, 1);
      const ratio = Math.min(Math.max(scrollY / max, 0), 1);
      bar.style.transform = `scaleX(${ratio})`;
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    return () => {
      removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);
  return <div ref={barRef} className="fixed inset-x-0 top-0 z-60 h-0.5 origin-left bg-blue will-change-transform" style={{ transform: 'scaleX(0)' }} />;
}

function Header() {
  const scrolled = useScrolled();
  const active = useScrollSpy(NAV_IDS);
  const dispatch = useDispatch();
  const menuOpen = useSelector((state: RootState) => state.ui.mobileNavOpen);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dispatch(setMobileNavOpen(false));
    };
    addEventListener('keydown', onKeyDown);
    return () => removeEventListener('keydown', onKeyDown);
  }, [menuOpen, dispatch]);

  return (
    <header className={cn('sticky top-0 z-50 border-b border-line/80 bg-cream/85 backdrop-blur-md transition-shadow duration-300', scrolled && 'shadow-[0_10px_30px_-18px_rgba(15,23,42,.22)]')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="#top" aria-label="Trang chủ BitHawk" className="transition-transform duration-300 hover:scale-[1.03]"><Logo /></a>
        <nav className="hidden items-center gap-8 text-[15px] font-medium text-sub md:flex" aria-label="Điều hướng chính">
          {NAV_LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id ? 'true' : undefined}
              className="relative py-1 transition-colors hover:text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-blue after:transition-transform after:duration-300 aria-[current=true]:text-ink aria-[current=true]:after:scale-x-100"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2.5">
          <Link to="/login" className="hidden whitespace-nowrap rounded-full px-3.5 py-2 text-[15px] font-medium text-sub transition-colors hover:text-ink sm:inline-flex">
            Đăng nhập
          </Link>
          <Button size="md" href="#demo" className="hidden whitespace-nowrap sm:inline-flex">Thử demo ngay</Button>
          <button
            type="button"
            aria-label={menuOpen ? 'Đóng menu điều hướng' : 'Mở menu điều hướng'}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => dispatch(toggleMobileNav())}
            className="grid h-10 w-10 place-items-center rounded-full border border-line bg-paper text-ink transition-colors hover:border-ink/40 md:hidden"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {menuOpen ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {menuOpen && (
        <nav id="mobile-nav" aria-label="Điều hướng di động" className="border-t border-line bg-paper px-6 py-4 md:hidden">
          <ul className="space-y-1">
            {NAV_LINKS.map((l) => (
              <li key={l.id}>
                <a
                  href={`#${l.id}`}
                  aria-current={active === l.id ? 'true' : undefined}
                  onClick={() => dispatch(setMobileNavOpen(false))}
                  className={cn(
                    'block rounded-xl px-3 py-2.5 text-base font-medium transition-colors',
                    active === l.id ? 'bg-cream text-ink' : 'text-sub hover:bg-cream/60 hover:text-ink',
                  )}
                >
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3">
            <Button size="block" variant="outline" to="/login" onClick={() => dispatch(setMobileNavOpen(false))}>Đăng nhập</Button>
            <Button size="block" href="#demo" onClick={() => dispatch(setMobileNavOpen(false))}>Thử demo ngay</Button>
          </div>
        </nav>
      )}
    </header>
  );
}

export default function MainLayout() {
  return (
    <>
      <ScrollProgress />
      <Header />
      <main><Outlet /></main>
      <Footer />
    </>
  );
}
