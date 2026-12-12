import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import StatusPill, { type PillKind } from '@/components/ui/StatusPill';
import { COVERAGE_LABEL, OWASP, OWASP_BY_ID, type Coverage as Level } from '@/constants/owasp';
import { cn } from '@/lib/utils';

type Filter = 'all' | Level;

const KIND: Record<Level, PillKind> = { core: 'ok', partial: 'ask', out: 'muted' };
const SUMMARY_META: { level: Level; accent: string; note: string }[] = [
  { level: 'core', accent: 'text-emerald-700', note: 'Nhiệm vụ cốt lõi của Shield, có test phủ' },
  { level: 'partial', accent: 'text-amber-700', note: 'Có lớp kiểm soát và ghi rõ giới hạn' },
  { level: 'out', accent: 'text-sub', note: 'Ngoài tầng runtime của Shield' },
];

export default function Coverage() {
  const { hash } = useLocation();
  const targetId = hash.startsWith('#') ? hash.slice(1) : '';
  // Tie filter selection to the current hash so navigating to a new #id resets to 'all' during render without setState-in-effect.
  const [filterState, setFilterState] = useState<{ hash: string; value: Filter }>({ hash, value: 'all' });
  const filter: Filter = filterState.hash === hash ? filterState.value : 'all';
  const setFilter = (value: Filter | ((cur: Filter) => Filter)) =>
    setFilterState((prev) => {
      const cur = prev.hash === hash ? prev.value : 'all';
      return { hash, value: typeof value === 'function' ? value(cur) : value };
    });

  const count = (s: Level) => OWASP.filter((o) => o.status === s).length;

  useEffect(() => {
    if (!targetId || !OWASP_BY_ID[targetId]) return;
    document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [targetId]);

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: 'all', label: 'Tất cả', count: OWASP.length },
    { value: 'core', label: COVERAGE_LABEL.core, count: count('core') },
    { value: 'partial', label: COVERAGE_LABEL.partial, count: count('partial') },
    { value: 'out', label: COVERAGE_LABEL.out, count: count('out') },
  ];

  const group = (prefix: string, title: string) => {
    const items = OWASP.filter((o) => o.id.startsWith(prefix) && (filter === 'all' || o.status === filter));
    return (
      <Card title={`${title} (${items.length})`}>
        {items.length === 0 ? (
          <p className="text-sm text-sub">Không có mục nào khớp bộ lọc hiện tại.</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((o) => {
              const highlighted = targetId === o.id;
              return (
                <li
                  key={o.id}
                  id={o.id}
                  className={cn(
                    'scroll-mt-24 py-4 transition-colors first:pt-0 last:pb-0',
                    highlighted && '-mx-3 rounded-xl bg-blue/5 px-3 ring-1 ring-blue/30 first:pt-4 last:pb-4',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-sub">{o.id}</span>
                    <span className="font-medium text-ink">{o.name}</span>
                    <StatusPill surface="light" kind={KIND[o.status]}>{COVERAGE_LABEL[o.status]}</StatusPill>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink"><span className="text-sub">Đã làm: </span>{o.control}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink"><span className="text-sub">Chưa làm: </span>{o.gap}</p>
                  {o.evidence && <p className="mt-1.5 text-[13px] leading-relaxed text-sub">Bằng chứng: {o.evidence}</p>}
                  {o.demo && (
                    <Link to={o.demo} className="mt-2 inline-block text-sm font-medium text-blue hover:underline">
                      {o.demo === '/playground' ? 'Xem trong Thử nghiệm' : 'Mở Quét rủi ro'} →
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    );
  };

  return (
    <>
      <PageHeader
        title="Độ phủ OWASP"
        subtitle="Đối chiếu minh bạch với OWASP Top 10 for LLM Applications 2026 và Top 10 for Agentic Applications 2026."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {SUMMARY_META.map(({ level, accent, note }) => {
          const active = filter === level;
          return (
            <button
              key={level}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter((cur) => (cur === level ? 'all' : level))}
              className={cn(
                'rounded-2xl border bg-paper p-4 text-left transition-colors hover:border-ink/40 focus-visible:outline-2 focus-visible:outline-blue',
                active ? 'border-ink ring-1 ring-ink/15' : 'border-line',
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <StatusPill surface="light" kind={KIND[level]}>{COVERAGE_LABEL[level]}</StatusPill>
                <span className={cn('font-display text-2xl font-semibold tabular-nums', accent)}>{count(level)}</span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-sub">{note}</p>
            </button>
          );
        })}
      </div>

      <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Lọc theo mức độ phủ">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            onClick={() => setFilter(f.value)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-medium tabular-nums transition-colors',
              filter === f.value ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-sub hover:border-ink hover:text-ink',
            )}
          >
            {f.label} ({f.count})
          </button>
        ))}
      </div>

      <div className="space-y-6">
        {group('ASI', 'Agentic Top 10 (ASI)')}
        {group('LLM', 'LLM Top 10')}
      </div>
    </>
  );
}
