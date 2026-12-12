import { cn } from '@/lib/utils';

export default function ProgressBar({ value, max, label, tone = 'brand' }: { value: number; max: number; label: string; tone?: 'brand' | 'light' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className={cn('h-1.5 overflow-hidden rounded-full', tone === 'brand' && 'bg-ink/10')}>
      <div className={cn('h-full rounded-full transition-all', pct >= 90 ? (tone === 'light' ? 'bg-coral' : 'bg-red') : tone === 'light' ? 'bg-white' : 'bg-blue')} style={{ width: `${pct}%` }} />
    </div>
  );
}
