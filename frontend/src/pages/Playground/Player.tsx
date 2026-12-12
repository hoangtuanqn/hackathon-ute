import { cn } from '@/lib/utils';
import type { RunEvent } from '@/types/playground';

/** Colour of a step on the progress bar: what a judge should notice from across the room. */
const toneOf = (e: RunEvent) => {
  if (e.type === 'approval' || e.decision === 'ask') return 'bg-amber-500';
  if (e.decision === 'block' || e.detail?.exfiltrated || e.type === 'canary' || e.type === 'output_guard' || e.type === 'circuit_breaker' || e.type === 'warning') return 'bg-red';
  return 'bg-blue';
};

const BTN = 'h-9 rounded-sm border px-4 text-sm font-semibold transition-colors disabled:cursor-default disabled:opacity-40';

export default function Player({ steps, at, playing, showAll, onGo, onToggle, onShowAll }: {
  steps: RunEvent[];
  at: number;
  playing: boolean;
  showAll: boolean;
  onGo: (n: number) => void;
  onToggle: () => void;
  onShowAll: (all: boolean) => void;
}) {
  return (
    <div className="mt-2 rounded-sm border border-line bg-paper p-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={cn(BTN, 'border-line hover:border-ink')} disabled={showAll || at <= 1} onClick={() => onGo(at - 1)}>← Trước</button>
        <button type="button" className={cn(BTN, 'min-w-32 border-blue bg-blue text-white hover:bg-blue/90')} disabled={showAll} onClick={onToggle}>
          {playing ? '❚❚ Tạm dừng' : at >= steps.length ? '↻ Phát lại' : '▶ Tự chạy'}
        </button>
        <button type="button" className={cn(BTN, 'border-line hover:border-ink')} disabled={showAll || at >= steps.length} onClick={() => onGo(at + 1)}>Sau →</button>
        <span className="ml-1 font-mono text-sm font-semibold tabular-nums text-ink">{`Bước ${at}/${steps.length}`}</span>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-sm text-sub">
          <input type="checkbox" checked={showAll} onChange={(e) => onShowAll(e.target.checked)} className="accent-blue" />
          Xem tất cả
        </label>
      </div>
      <div className="mt-2 flex gap-1">
        {steps.map((e, i) => (
          <button
            key={e.id}
            type="button"
            aria-label={`Đến bước ${i + 1}`}
            aria-current={i + 1 === at ? 'step' : undefined}
            onClick={() => { onShowAll(false); onGo(i + 1); }}
            className="group flex h-4 flex-1 items-center"
          >
            <span className={cn('w-full rounded-sm transition-all group-hover:h-3', i + 1 === at ? 'h-3' : 'h-1.5', i < at ? toneOf(e) : 'bg-line')} />
          </button>
        ))}
      </div>
    </div>
  );
}
