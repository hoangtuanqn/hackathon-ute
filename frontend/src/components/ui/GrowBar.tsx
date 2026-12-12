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
  const [ref, inView] = useInView<HTMLElement>(0.35);
  const drawn = reduce || inView;
  const transform = axis === 'width' ? `scaleX(${drawn ? 1 : 0})` : `scaleY(${drawn ? 1 : 0})`;
  return (
    <i
      ref={ref}
      style={{ [axis]: `${value}%`, transform, transitionDelay: `${delay}ms` }}
      className={cn(
        'block rounded-sm transition-transform duration-700 ease-out will-change-transform',
        axis === 'width' ? 'origin-left' : 'origin-bottom',
        className,
      )}
    />
  );
}
