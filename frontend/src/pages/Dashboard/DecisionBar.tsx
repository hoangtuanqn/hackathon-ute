import { cn } from '@/lib/utils';
import type { Decision } from '@/types/playground';

const PARTS: { key: Decision; label: string; bar: string; dot: string }[] = [
  { key: 'allow', label: 'Cho phép', bar: 'bg-emerald-500', dot: 'bg-emerald-500' },
  { key: 'ask', label: 'Cần duyệt', bar: 'bg-amber-500', dot: 'bg-amber-500' },
  { key: 'block', label: 'Đã chặn', bar: 'bg-red', dot: 'bg-red' },
];

/** One whole split into three parts: a thin segmented bar plus a legend that carries the numbers. */
export default function DecisionBar({ counts }: { counts: Record<Decision, number> }) {
  const total = PARTS.reduce((n, p) => n + counts[p.key], 0);
  const summary = PARTS.map((p) => `${counts[p.key]} ${p.label.toLowerCase()}`).join(', ');
  return (
    <div>
      <div role="img" aria-label={`Quyết định cho lời gọi tool: ${summary}`} className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-ink/10">
        {PARTS.map((p) => counts[p.key] > 0 && <span key={p.key} className={cn('first:rounded-l-full last:rounded-r-full', p.bar)} style={{ flexGrow: counts[p.key] }} />)}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-4">
        {PARTS.map((p) => (
          <div key={p.key}>
            <dt className="flex items-center gap-2 text-sm text-sub"><span className={cn('h-2.5 w-2.5 rounded-sm', p.dot)} aria-hidden="true" />{p.label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {counts[p.key].toLocaleString('vi-VN')}
              <span className="ml-1.5 text-sm font-normal text-sub">{total ? Math.round((counts[p.key] / total) * 100) : 0}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
