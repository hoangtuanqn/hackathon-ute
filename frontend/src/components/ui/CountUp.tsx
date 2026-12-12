import { useEffect, useState } from 'react';
import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';

export default function CountUp({ end, duration = 1100 }: { end: number; duration?: number }) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<HTMLSpanElement>(0.6);
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView || reduce) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const k = Math.min((now - start) / duration, 1);
      setValue(Math.round(end * (1 - (1 - k) ** 3)));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce, end, duration]);

  return <span ref={ref}>{(reduce ? end : value).toLocaleString('vi-VN')}</span>;
}
