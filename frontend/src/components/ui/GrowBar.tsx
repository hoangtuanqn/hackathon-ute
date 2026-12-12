import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

interface GrowBarProps {
  axis: 'height' | 'width';
  value: number;
  delay?: number;
  className?: string;
}

/** Animates bar reveal via GPU-composited scale transform without layout reflow. */
export default function GrowBar({ axis, value, delay = 0, className }: GrowBarProps) {
  const reduce = useReducedMotion();
  // Observe the unscaled wrapper so Chromium IntersectionObserver always sees a non-zero box.
  const [ref, inView] = useInView<HTMLSpanElement>(0.2);
  const drawn = reduce || inView;
  const transform = axis === 'width' ? `scaleX(${drawn ? 1 : 0})` : `scaleY(${drawn ? 1 : 0})`;
  return (
    <span
      ref={ref}
      style={{ [axis]: `${value}%` }}
      className={cn('block', axis === 'width' ? 'h-full' : 'w-full')}
    >
      <i
        style={{ transform, transitionDelay: `${delay}ms` }}
        className={cn(
          'block h-full w-full rounded-sm transition-transform duration-700 ease-out will-change-transform',
          axis === 'width' ? 'origin-left' : 'origin-bottom',
          className,
        )}
      />
    </span>
  );
}
