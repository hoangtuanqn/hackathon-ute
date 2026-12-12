import { useState } from 'react';
import Card from '@/components/ui/Card';
import ProgressBar from '@/components/ui/ProgressBar';
import RankedBars from '@/components/ui/RankedBars';
import { cn } from '@/lib/utils';
import type { ApiKeyOverview, ApiStats } from '@/types/apiKey';

const PARTS = [
  { key: 'ok', label: 'Cho qua', color: 'bg-sky' },
  { key: 'blocked', label: 'Bị chặn', color: 'bg-blue' },
  { key: 'error', label: 'Lỗi', color: 'bg-red' },
] as const;

const num = (n: number) => n.toLocaleString('vi-VN');
const shortDate = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}`;

function Tile({ label, value, note, children }: { label: string; value: string; note: string; children?: React.ReactNode }) {
  return (
    <div className="border border-line bg-paper p-4">
      <p className="text-sm text-sub">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{value}</p>
      {children}
      <p className="mt-1 text-xs text-sub">{note}</p>
    </div>
  );
}

/** Stacked bars, one per day. Pointing at or focusing a day puts its numbers in the line above. */
function DailyChart({ days }: { days: ApiStats['days'] }) {
  const [active, setActive] = useState<number>();
  const max = Math.max(1, ...days.map((d) => d.ok + d.blocked + d.error));
  const shown = active === undefined ? undefined : days[active];
  const describe = (d: ApiStats['days'][number]) => `${shortDate(d.date)}: ${PARTS.map((p) => `${num(d[p.key])} ${p.label.toLowerCase()}`).join(', ')}`;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sub">
        <ul className="flex gap-3">
          {PARTS.map((p) => <li key={p.key} className="flex items-center gap-1.5"><span className={cn('h-2.5 w-2.5', p.color)} aria-hidden="true" />{p.label}</li>)}
        </ul>
        <span className="tabular-nums">{shown ? describe(shown) : `Cao nhất: ${num(Math.max(...days.map((d) => d.ok + d.blocked + d.error)))} request/ngày`}</span>
      </div>
      <div className="mt-3 flex h-40 items-stretch gap-0.5 border-b border-line" onMouseLeave={() => setActive(undefined)}>
        {days.map((d, i) => (
          <button
            key={d.date}
            type="button"
            aria-label={describe(d)}
            onMouseEnter={() => setActive(i)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(undefined)}
            className={cn('flex min-w-0 flex-1 flex-col-reverse gap-0.5', active === i && 'bg-ink/5')}
          >
            {PARTS.map((p) => d[p.key] > 0 && <span key={p.key} className={cn('block min-h-0.5 w-full', p.color)} style={{ height: `${(d[p.key] / max) * 100}%` }} />)}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-xs tabular-nums text-sub">
        <span>{shortDate(days[0]!.date)}</span>
        <span>{shortDate(days.at(-1)!.date)}</span>
      </div>
    </div>
  );
}

export default function Stats({ usage, stats }: { usage: ApiKeyOverview['usage']; stats: ApiStats }) {
  const left = Math.max(0, usage.limit - usage.used);
  const rate = stats.total ? (stats.errors / stats.total) * 100 : 0;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Request" value={num(usage.used)} note="Tháng này" />
        <Tile label="Còn lại" value={num(left)} note={`Trên ${num(usage.limit)} mỗi tháng`}>
          {usage.limit > 0 && <div className="mt-2"><ProgressBar value={usage.used} max={usage.limit} label="Hạn mức đã dùng trong tháng" /></div>}
        </Tile>
        <Tile label="Bị chặn" value={num(stats.blocked)} note="Shield và Guard, 30 ngày" />
        <Tile label="Tỉ lệ lỗi" value={`${rate.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`} note={`${num(stats.errors)} request lỗi, 30 ngày`} />
      </div>
      {stats.total === 0 ? (
        <Card title="Request theo ngày"><p className="text-sm text-sub">Chưa có request nào trong 30 ngày qua.</p></Card>
      ) : (
        <>
          <Card title="Request theo ngày"><DailyChart days={stats.days} /></Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Theo chức năng"><RankedBars rows={stats.byEndpoint} empty="Chưa có dữ liệu." /></Card>
            <Card title="Theo key"><RankedBars rows={stats.byKey} empty="Chưa có dữ liệu." /></Card>
          </div>
        </>
      )}
    </div>
  );
}
