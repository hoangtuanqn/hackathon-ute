import { useEffect, useState, type ElementType, type HTMLAttributes } from 'react';
import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

type RevealProps = HTMLAttributes<HTMLElement> & { as?: ElementType; delay?: number };

/** Fades and lifts its element in when it scrolls into view. `delay` staggers siblings. */
export default function Reveal({ as: Tag = 'div', delay = 0, className, style, children, ...rest }: RevealProps) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLElement>(0.12);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setSettled(true), 1200);
    return () => clearTimeout(t);
  }, [inView]);

  const shown = reduce || inView;
  return (
    <Tag
      ref={ref}
      style={{ ...style, transitionDelay: settled ? undefined : `${Math.min(delay, 5) * 70}ms` }}
      className={cn('transition-[opacity,transform] duration-700 ease-out', !shown && 'translate-y-6 opacity-0', className)}
      {...rest}
    >
      {children}
    </Tag>
  );
}
