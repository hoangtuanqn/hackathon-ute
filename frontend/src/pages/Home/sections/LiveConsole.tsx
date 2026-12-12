import { useEffect, useRef, useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import { FEED_EVENTS, SIMULATED_ATTACKS, type FeedEvent } from '@/constants/landing';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

interface Row extends FeedEvent { id: number; time: string }
interface FeedState { n: number; total: number; ok: number; bad: number; rows: Row[]; selectedId: number | null }

const T0 = Date.now();
const pushEvent = (s: FeedState, e: FeedEvent, selectNew = false): FeedState => {
  const time = new Date(T0 + s.n * 1700).toTimeString().slice(0, 8);
  return {
    n: s.n + 1,
    total: s.total + 1,
    ok: s.ok + (e.kind === 'bad' ? 0 : 1),
    bad: s.bad + (e.kind === 'bad' ? 1 : 0),
    rows: [{ ...e, id: s.n, time }, ...s.rows].slice(0, 8),
    selectedId: selectNew ? s.n : s.selectedId,
  };
};
const advance = (s: FeedState): FeedState => pushEvent(s, FEED_EVENTS[s.n % FEED_EVENTS.length]);
const initial = (): FeedState => Array.from({ length: 6 }).reduce<FeedState>((s) => advance(s), { n: 0, total: 12840, ok: 12311, bad: 529, rows: [], selectedId: null });

const fmt = (n: number) => n.toLocaleString('vi-VN');

export default function LiveConsole({ className }: { className?: string }) {
  const reduce = useReducedMotion();
  const [feed, setFeed] = useState(initial);
  const [paused, setPaused] = useState(false);
  const attackIdxRef = useRef(0);
  const winRef = useRef<HTMLDivElement>(null);

  const selectedRow = feed.rows.find((r) => r.id === feed.selectedId) ?? null;

  useEffect(() => {
    if (reduce || paused) return;
    const id = setInterval(() => setFeed(advance), 1700);
    return () => clearInterval(id);
  }, [reduce, paused]);

  const selectRow = (id: number) => {
    if (feed.selectedId === id) {
      setFeed((prev) => ({ ...prev, selectedId: null }));
      return;
    }
    setFeed((prev) => ({ ...prev, selectedId: id }));
    setPaused(true);
  };

  const simulateAttack = () => {
    const attack = SIMULATED_ATTACKS[attackIdxRef.current % SIMULATED_ATTACKS.length];
    attackIdxRef.current += 1;
    setFeed((prev) => pushEvent(prev, attack, true));
    setPaused(true);
  };

  const tilt = (e: React.PointerEvent<HTMLElement>) => {
    const win = winRef.current;
    if (!win || reduce || !matchMedia('(hover:hover)').matches) return;
    const r = win.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    win.style.transform = `perspective(1400px) rotateX(${(-y * 3).toFixed(2)}deg) rotateY(${(x * 4).toFixed(2)}deg)`;
  };

  return (
    <figure
      style={{ animationDelay: '.24s' }}
      className={cn('animate-rise mx-auto mt-14 max-w-5xl text-left', className)}
      onPointerMove={tilt}
      onPointerLeave={() => winRef.current && (winRef.current.style.transform = '')}
    >
      <div ref={winRef} className="relative overflow-hidden rounded-2xl border border-ink/15 bg-ink2 text-cream shadow-[0_32px_70px_-24px_rgba(9,9,11,0.35)] ring-1 ring-white/10 antialiased transition-transform duration-200 ease-out will-change-transform">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => <i key={i} className="h-3 w-3 rounded-full bg-white/15" />)}
            <span className="ml-3 font-mono text-[13px] text-white/50">gateway · production</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={simulateAttack}
              className="whitespace-nowrap rounded-full border border-coral/40 bg-red/15 px-3 py-1 font-mono text-xs font-medium text-coral transition-colors hover:border-coral/70 hover:bg-red/25 active:scale-95"
            >
              + Giả lập tấn công
            </button>
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="whitespace-nowrap rounded-full border border-white/15 px-3 py-1 font-mono text-xs text-white/75 transition-colors hover:border-white/40 hover:text-cream"
            >
              {paused ? 'Tiếp tục' : 'Tạm dừng'}
            </button>
            <span className="flex items-center gap-2 whitespace-nowrap font-mono text-[13px] text-white/65">
              <span className={cn('h-1.5 w-1.5 rounded-full', paused ? 'bg-white/40' : 'bg-sky')} />
              {paused ? 'đã tạm dừng' : 'chế độ enforce'}
            </span>
          </div>
        </div>
        <div className="grid gap-px bg-white/10 sm:grid-cols-3">
          {[
            ['Lượt đã kiểm tra', feed.total, ''],
            ['Cho phép', feed.ok, ''],
            ['Đã chặn', feed.bad, 'text-coral'],
          ].map(([label, value, tone]) => (
            <div key={label} className="bg-ink2 px-6 py-5">
              <p className="font-mono text-xs uppercase tracking-wider text-white/50">{label}</p>
              <p className={cn('mt-1 font-display text-4xl font-semibold tabular-nums tracking-[-0.015em]', tone)}>{fmt(Number(value))}</p>
            </div>
          ))}
        </div>
        {selectedRow && (
          <div className="animate-rise border-y border-white/15 bg-ink px-5 py-4 text-[13px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-mono">
                <StatusPill kind={selectedRow.kind}>{selectedRow.label}</StatusPill>
                <span className="text-white/45">rule</span>
                <code className="rounded bg-white/10 px-2 py-0.5 text-sky">{selectedRow.rule}</code>
                <span className="text-white/30">·</span>
                <span className="tabular-nums text-white/65">{selectedRow.latencyMs}ms</span>
              </div>
              <button
                type="button"
                onClick={() => { setFeed((prev) => ({ ...prev, selectedId: null })); setPaused(false); }}
                className="font-mono text-xs text-white/60 transition-colors hover:text-cream"
              >
                Đóng &amp; tiếp tục
              </button>
            </div>
            <p className="mt-2 font-sans text-[15px] text-cream/90">{selectedRow.reason}</p>
          </div>
        )}
        <div className="h-[21rem] divide-y divide-white/5 overflow-hidden font-mono text-sm" aria-label="Nhật ký yêu cầu mô phỏng">
          {feed.rows.map((r) => {
            const isSelected = r.id === feed.selectedId;
            return (
              <button
                key={r.id}
                type="button"
                aria-expanded={isSelected}
                onClick={() => selectRow(r.id)}
                className={cn(
                  'grid w-full grid-cols-[72px_1fr_auto] items-center gap-4 px-5 py-3 text-left transition-colors sm:grid-cols-[72px_1.4fr_1fr_auto]',
                  isSelected ? 'bg-white/[.08]' : 'hover:bg-white/[.04]',
                  r.kind === 'bad' ? 'animate-rise-flash' : 'animate-rise',
                )}
              >
                <span className="text-white/35 tabular-nums">{r.time}</span>
                <span className="truncate">{r.request}</span>
                <span className="hidden truncate text-white/40 sm:block">{r.source}</span>
                <span className="flex justify-end"><StatusPill kind={r.kind}>{r.label}</StatusPill></span>
              </button>
            );
          })}
        </div>
      </div>
      <figcaption className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[13px] text-sub">
        <span>Hình 1 — Nhật ký yêu cầu trực tiếp. Dữ liệu mô phỏng.</span>
        <span>Bấm vào một dòng hoặc giả lập tấn công để xem lý do quyết định.</span>
      </figcaption>
    </figure>
  );
}
