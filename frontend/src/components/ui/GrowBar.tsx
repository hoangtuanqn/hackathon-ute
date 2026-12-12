import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

interface GrowBarProps {
  axis: 'height' | 'width';
  value: number;
  delay?: number;
  className?: string;
}

/** A bar that animates from 0 to `value` percent when scrolled into view. */
export default function GrowBar({ axis, value, delay = 0, className }: GrowBarProps) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLElement>(0.35);
  const size = reduce || inView ? value : 0;
  return (
    <i
      ref={ref}
      style={{ [axis]: `${size}%`, transitionDelay: `${delay}ms` }}
      className={cn('block rounded-sm transition-all duration-700 ease-out', className)}
    />
  );
}
