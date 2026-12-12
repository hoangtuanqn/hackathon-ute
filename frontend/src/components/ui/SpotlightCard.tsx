import type { PointerEvent, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import Reveal from './Reveal';

/** Light card with a soft blue glow that follows the pointer. */
export default function SpotlightCard({ className, delay, children }: { className?: string; delay?: number; children: ReactNode }) {
  const onMove = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - r.top}px`);
  };
  return (
    <Reveal
      as="article"
      delay={delay}
      onPointerMove={onMove}
      className={cn(
        'rounded-3xl border border-line bg-cream p-6 transition-[border-color,opacity,transform] duration-300 hover:border-blue/40 hover:bg-[radial-gradient(280px_circle_at_var(--mx,50%)_var(--my,50%),rgba(38,64,200,.10),transparent_70%)]',
        className,
      )}
    >
      {children}
    </Reveal>
  );
}
