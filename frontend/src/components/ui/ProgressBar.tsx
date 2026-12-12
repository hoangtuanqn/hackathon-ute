import { cn } from '@/lib/utils';

export default function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={max} className="h-1.5 overflow-hidden rounded-full bg-ink/10">
      <div className={cn('h-full rounded-full transition-all', pct >= 90 ? 'bg-red' : 'bg-blue')} style={{ width: `${pct}%` }} />
    </div>
  );
}
