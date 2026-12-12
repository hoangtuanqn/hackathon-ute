import ColorIcon, { type ColorIconName } from '@/components/ui/ColorIcon';
import { cn } from '@/lib/utils';
import type { Decision } from '@/types/playground';

const PARTS: { key: Decision; label: string; bar: string; icon: ColorIconName; tile: string }[] = [
  { key: 'allow', label: 'Cho phép', bar: 'bg-blue/30', icon: 'check', tile: 'bg-blue/5 text-blue' },
  { key: 'ask', label: 'Cần duyệt', bar: 'bg-blue/60', icon: 'clock', tile: 'bg-blue/5 text-blue' },
  { key: 'block', label: 'Đã chặn', bar: 'bg-[#17236b]', icon: 'ban', tile: 'bg-blue/5 text-blue' },
];

/** One whole split into three parts: a thin segmented bar plus a legend that carries the numbers. */
export default function DecisionBar({ counts }: { counts: Record<Decision, number> }) {
  const total = PARTS.reduce((n, p) => n + counts[p.key], 0);
  const summary = PARTS.map((p) => `${counts[p.key]} ${p.label.toLowerCase()}`).join(', ');
  return (
    <div>
      <div role="img" aria-label={`Quyết định cho lời gọi tool: ${summary}`} className="flex h-4 gap-1 overflow-hidden rounded-full bg-ink/10">
        {PARTS.map((p) => counts[p.key] > 0 && <span key={p.key} className={cn('first:rounded-l-full last:rounded-r-full', p.bar)} style={{ flexGrow: counts[p.key] }} />)}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        {PARTS.map((p) => (
          <div key={p.key} className={cn('rounded-sm border border-current/20 p-3 sm:p-4', p.tile)}>
            <dt className="flex items-center gap-1.5 text-[13px] font-semibold"><ColorIcon name={p.icon} className="h-5 w-5 shrink-0" />{p.label}</dt>
            <dd className="mt-2 text-2xl font-bold tabular-nums text-ink">
              {counts[p.key].toLocaleString('vi-VN')}
              <span className="ml-1.5 text-sm font-medium text-sub">{total ? Math.round((counts[p.key] / total) * 100) : 0}%</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
