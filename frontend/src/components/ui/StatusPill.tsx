import { cn } from '@/lib/utils';

export type PillKind = 'ok' | 'bad' | 'ask' | 'muted';
export type PillSurface = 'dark' | 'light';

const STYLES: Record<PillSurface, Record<PillKind, { pill: string; dot: string }>> = {
  dark: {
    ok: { pill: 'bg-white/10 text-white/75', dot: 'bg-white/50' },
    muted: { pill: 'bg-white/10 text-white/50', dot: 'bg-white/30' },
    bad: { pill: 'bg-red/25 text-coral', dot: 'bg-coral' },
    ask: { pill: 'bg-sky/15 text-sky', dot: 'bg-sky' },
  },
  light: {
    ok: { pill: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-600' },
    muted: { pill: 'bg-ink/8 text-sub', dot: 'bg-sub/60' },
    bad: { pill: 'bg-red/15 text-red', dot: 'bg-red' },
    ask: { pill: 'bg-amber-100 text-amber-800', dot: 'bg-amber-600' },
  },
};

export default function StatusPill({
  kind,
  surface = 'dark',
  children,
}: {
  kind: PillKind;
  surface?: PillSurface;
  children: string;
}) {
  const s = STYLES[surface][kind];
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', s.pill)}>
      <i className={cn('h-1.5 w-1.5 rounded-full', s.dot)} />
      {children}
    </span>
  );
}
