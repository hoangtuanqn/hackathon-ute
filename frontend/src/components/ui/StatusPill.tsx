import { cn } from '@/lib/utils';

export type PillKind = 'ok' | 'bad' | 'ask' | 'muted';

const styles: Record<PillKind, { pill: string; dot: string }> = {
  ok: { pill: 'bg-white/10 text-white/75', dot: 'bg-white/50' },
  muted: { pill: 'bg-white/10 text-white/50', dot: 'bg-white/30' },
  bad: { pill: 'bg-red/25 text-coral', dot: 'bg-coral' },
  ask: { pill: 'bg-sky/15 text-sky', dot: 'bg-sky' },
};

export default function StatusPill({ kind, children }: { kind: PillKind; children: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold', styles[kind].pill)}>
      <i className={cn('h-1.5 w-1.5 rounded-full', styles[kind].dot)} />
      {children}
    </span>
  );
}
