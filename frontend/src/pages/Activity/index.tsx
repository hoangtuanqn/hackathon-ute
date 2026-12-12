import { useEffect, useState } from 'react';
import { eventsRequest } from '@/api-requests/dashboard.requests';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import { cn } from '@/lib/utils';
import type { DashboardEvent } from '@/types/dashboard';
import type { Decision } from '@/types/playground';
import { describeEvent, EVENT_LABEL } from '@/utils/events';

const PAGE_SIZE = 20;
const FILTERS: { value: Decision | undefined; label: string }[] = [
  { value: undefined, label: 'All' }, { value: 'allow', label: 'Allowed' }, { value: 'ask', label: 'Needs approval' }, { value: 'block', label: 'Blocked' },
];
const BADGE: Record<Decision, string> = { allow: 'bg-emerald-100 text-emerald-800', ask: 'bg-amber-100 text-amber-800', block: 'bg-red/15 text-red' };

export default function Activity() {
  const [decision, setDecision] = useState<Decision | undefined>();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<DashboardEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let live = true;
    eventsRequest(page, PAGE_SIZE, decision)
      .then((r) => { if (live) { setItems(r.items); setTotal(r.total); setState('ready'); } })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [page, decision]);

  return (
    <>
      <PageHeader title="Activity" subtitle="Every decision Shield made on your runs." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter by decision">
        {FILTERS.map((f) => (
          <button key={f.label} type="button" aria-pressed={decision === f.value} onClick={() => { setState('loading'); setDecision(f.value); setPage(1); }}
            className={cn('rounded-full border px-4 py-1.5 text-sm transition', decision === f.value ? 'border-ink bg-ink text-cream' : 'border-line text-sub hover:border-ink hover:text-ink')}>
            {f.label}
          </button>
        ))}
      </div>
      <Card className="overflow-x-auto p-0">
        {state === 'error' ? <p role="alert" className="p-6 text-center text-sm text-red">Could not load activity.</p>
          : state === 'loading' ? <p className="p-6 text-center text-sm text-sub">Loading…</p>
          : items.length ? (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wider text-sub">
                <tr><th className="px-5 py-3 font-semibold">Time</th><th className="px-5 py-3 font-semibold">Type</th><th className="px-5 py-3 font-semibold">Details</th><th className="px-5 py-3 font-semibold">Decision</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap px-5 py-3 text-sub">{new Date(e.createdAt).toLocaleString()}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-ink">{EVENT_LABEL[e.type]}</td>
                    <td className="px-5 py-3 text-ink [overflow-wrap:anywhere]">{describeEvent(e)}</td>
                    <td className="px-5 py-3">{e.decision && <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', BADGE[e.decision])}>{e.decision}</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <p className="p-6 text-center text-sm text-sub">No events match this filter.</p>}
      </Card>
      <Pagination page={page} total={total} pageSize={PAGE_SIZE} onPage={(p) => { setState('loading'); setPage(p); }} />
    </>
  );
}
