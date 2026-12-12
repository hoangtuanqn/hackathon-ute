import { useEffect, useState } from 'react';
import { Outlet } from 'react-router';
import Logo from '@/components/Logo';
import Button from '@/components/ui/Button';
import { NAV_IDS, NAV_LINKS } from '@/constants/landing';
import { useScrolled, useScrollSpy } from '@/hooks/useScrollSpy';
import { cn } from '@/lib/utils';

function ScrollProgress() {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const onScroll = () => setProgress(scrollY / Math.max(document.documentElement.scrollHeight - innerHeight, 1));
    addEventListener('scroll', onScroll, { passive: true });
    return () => removeEventListener('scroll', onScroll);
  }, []);
  return <div className="fixed inset-x-0 top-0 z-60 h-0.5 origin-left bg-blue" style={{ transform: `scaleX(${progress})` }} />;
}

function Header() {
  const scrolled = useScrolled();
  const active = useScrollSpy(NAV_IDS);
  return (
    <header className={cn('sticky top-0 z-50 border-b border-line bg-cream/90 backdrop-blur transition-shadow duration-300', scrolled && 'shadow-[0_10px_30px_-18px_rgba(21,23,30,.35)]')}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
        <a href="#top" aria-label="BitHawk home" className="transition duration-300 hover:scale-105"><Logo /></a>
        <nav className="hidden items-center gap-9 text-sm font-medium text-sub md:flex" aria-label="Primary">
          {NAV_LINKS.map((l) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id}
              className="relative py-1 transition hover:text-ink after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:rounded-full after:bg-blue after:transition-transform after:duration-300 aria-[current=true]:text-ink aria-[current=true]:after:scale-x-100"
            >
              {l.label}
            </a>
          ))}
        </nav>
        <Button size="md" href="#cta">Book a demo</Button>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="px-6 pb-10 text-sm text-sub">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-line pt-8">
        <span className="flex items-center gap-3"><Logo className="h-8" />© 2026 · Preview build</span>
        <span>Docs · Security · Contact</span>
      </div>
    </footer>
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
