import { useEffect, useRef, useState } from 'react';
import StatusPill from '@/components/ui/StatusPill';
import { FEED_EVENTS, type FeedEvent } from '@/constants/landing';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

interface Row extends FeedEvent { id: number; time: string }
interface FeedState { n: number; total: number; ok: number; bad: number; rows: Row[] }

const T0 = Date.now();
const advance = (s: FeedState): FeedState => {
  const e = FEED_EVENTS[s.n % FEED_EVENTS.length];
  const time = new Date(T0 + s.n * 1700).toTimeString().slice(0, 8);
  return {
    n: s.n + 1,
    total: s.total + 1,
    ok: s.ok + (e.kind === 'bad' ? 0 : 1),
    bad: s.bad + (e.kind === 'bad' ? 1 : 0),
    rows: [{ ...e, id: s.n, time }, ...s.rows].slice(0, 8),
  };
};
const initial = (): FeedState => Array.from({ length: 6 }).reduce<FeedState>((s) => advance(s), { n: 0, total: 12840, ok: 12311, bad: 529, rows: [] });

const fmt = (n: number) => n.toLocaleString('en-US');

export default function LiveConsole() {
  const reduce = useReducedMotion();
  const [feed, setFeed] = useState(initial);
  const winRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setFeed(advance), 1700);
    return () => clearInterval(id);
  }, [reduce]);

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
      style={{ animationDelay: '.6s' }}
      className="animate-rise mx-auto mt-16 max-w-5xl text-left"
      onPointerMove={tilt}
      onPointerLeave={() => winRef.current && (winRef.current.style.transform = '')}
    >
      <div ref={winRef} className="overflow-hidden rounded-2xl border border-ink/80 bg-ink2 text-cream transition-transform duration-200 ease-out will-change-transform">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2">
            {[0, 1, 2].map((i) => <i key={i} className="h-3 w-3 rounded-full bg-white/15" />)}
            <span className="ml-3 font-mono text-xs text-white/45">gateway · production</span>
          </div>
          <span className="flex items-center gap-2 font-mono text-xs text-white/60"><span className="h-1.5 w-1.5 rounded-full bg-sky" />enforce mode</span>
        </div>
        <div className="grid gap-px bg-white/10 sm:grid-cols-3">
          {[
            ['Requests inspected', feed.total, ''],
            ['Allowed', feed.ok, ''],
            ['Blocked', feed.bad, 'text-coral'],
          ].map(([label, value, tone]) => (
            <div key={label} className="bg-ink2 px-6 py-5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-white/45">{label}</p>
              <p className={cn('mt-1 font-serif text-4xl tabular-nums', tone)}>{fmt(Number(value))}</p>
            </div>
          ))}
        </div>
        <div className="h-80 divide-y divide-white/5 overflow-hidden font-mono text-[13px]" aria-label="Simulated request log">
          {feed.rows.map((r) => (
            <div key={r.id} className={cn('grid grid-cols-[72px_1.4fr_1fr_auto] items-center gap-4 px-5 py-3 transition-colors hover:bg-white/[.04]', r.kind === 'bad' ? 'animate-rise-flash' : 'animate-rise')}>
              <span className="text-white/35">{r.time}</span>
              <span className="truncate">{r.request}</span>
              <span className="hidden truncate text-white/40 sm:block">{r.source}</span>
              <span className="flex justify-end"><StatusPill kind={r.kind}>{r.label}</StatusPill></span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-3 font-mono text-xs text-sub">Fig. 1 — Live request log. Simulated data.</figcaption>
    </figure>
  );
}
