import { cn } from '@/lib/utils';
import type { Decision } from '@/types/playground';

const PARTS: { key: Decision; label: string; arc: string; dot: string }[] = [
  { key: 'allow', label: 'Cho phép', arc: 'stroke-emerald-600', dot: 'bg-emerald-600' },
  { key: 'ask', label: 'Cần duyệt', arc: 'stroke-amber-500', dot: 'bg-amber-500' },
  { key: 'block', label: 'Đã chặn', arc: 'stroke-red', dot: 'bg-red' },
];

/** One whole split into three parts: a donut plus a legend that carries the numbers. */
export default function DecisionDonut({ counts }: { counts: Record<Decision, number> }) {
  const total = PARTS.reduce((n, p) => n + counts[p.key], 0);
  const pct = (n: number) => (total ? (n / total) * 100 : 0);
  const shown = PARTS.filter((p) => counts[p.key] > 0);
  const summary = PARTS.map((p) => `${counts[p.key]} ${p.label.toLowerCase()}`).join(', ');
  return (
    <div className="flex flex-wrap items-center gap-8">
      <div className="relative mx-auto h-44 w-44 shrink-0">
        <svg viewBox="0 0 100 100" role="img" aria-label={`Quyết định cho lời gọi tool: ${summary}`} className="h-full w-full -rotate-90">
          <circle cx="50" cy="50" r="42" fill="none" strokeWidth="12" className="stroke-ink/5" />
          {shown.map((p, i) => {
            const len = pct(counts[p.key]);
            const offset = -shown.slice(0, i).reduce((n, q) => n + pct(counts[q.key]), 0);
            return (
              <circle key={p.key} cx="50" cy="50" r="42" fill="none" strokeWidth="12" pathLength={100} strokeDasharray={`${shown.length > 1 ? Math.max(len - 0.8, 0.4) : 100} 100`} strokeDashoffset={offset} className={cn('transition-[stroke-width] hover:[stroke-width:15]', p.arc)}>
                <title>{`${p.label}: ${counts[p.key].toLocaleString('vi-VN')}`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 grid place-content-center text-center">
          <p className="text-3xl font-semibold tabular-nums text-ink">{total.toLocaleString('vi-VN')}</p>
          <p className="text-xs text-sub">lời gọi tool</p>
        </div>
      </div>
      <dl className="min-w-52 flex-1 space-y-2">
        {PARTS.map((p) => (
          <div key={p.key} className="flex items-center gap-3 rounded-xl bg-cream px-4 py-3">
            <dt className="flex flex-1 items-center gap-2.5 text-sm text-ink"><span className={cn('h-2.5 w-2.5 rounded-full', p.dot)} aria-hidden="true" />{p.label}</dt>
            <dd className="flex items-baseline gap-3 tabular-nums">
              <span className="text-lg font-semibold text-ink">{counts[p.key].toLocaleString('vi-VN')}</span>
              <span className="w-10 text-right text-sm text-sub">{Math.round(pct(counts[p.key]))}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
