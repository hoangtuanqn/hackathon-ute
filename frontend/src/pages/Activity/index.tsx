import { useEffect, useState } from 'react';
import { eventsRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import { cn } from '@/lib/utils';
import type { DashboardEvent } from '@/types/dashboard';
import type { Decision } from '@/types/playground';
import { DECISION_META, describeEvent, EVENT_LABEL } from '@/utils/events';

const PAGE_SIZE = 20;
const FILTERS: { value: Decision | undefined; label: string }[] = [
  { value: undefined, label: 'Tất cả' },
  { value: 'allow', label: 'Cho phép' },
  { value: 'ask', label: 'Cần duyệt' },
  { value: 'block', label: 'Đã chặn' },
];

export default function Activity() {
  const [decision, setDecision] = useState<Decision | undefined>();
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<DashboardEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let live = true;
    eventsRequest(page, PAGE_SIZE, decision)
      .then((r) => {
        if (!live) return;
        setItems(r.items);
        setTotal(r.total);
        setState('ready');
      })
      .catch(() => live && setState('error'));
    return () => { live = false; };
  }, [page, decision, reloadKey]);

  return (
    <>
      <PageHeader title="Hoạt động" subtitle="Mọi quyết định Shield đã đưa ra trong các lượt chạy của bạn." />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Lọc theo quyết định">
        {FILTERS.map((f) => (
          <button
            key={f.label}
            type="button"
            aria-pressed={decision === f.value}
            onClick={() => { setState('loading'); setDecision(f.value); setPage(1); }}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm font-medium transition',
              decision === f.value ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-sub hover:border-ink hover:text-ink',
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      <Card className="overflow-x-auto p-0">
        {state === 'error' ? (
          <div role="alert" className="flex flex-col items-center gap-3 p-6 text-center text-sm text-red">
            <p>Không tải được hoạt động.</p>
            <Button size="md" variant="outline" onClick={() => { setState('loading'); setReloadKey((k) => k + 1); }}>Thử lại</Button>
          </div>
        ) : state === 'loading' ? (
          <div className="divide-y divide-line p-4" aria-busy="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-lg bg-ink/5 my-2" />
            ))}
          </div>
        ) : items.length ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream/60 text-xs uppercase tracking-wider text-sub">
              <tr>
                <th className="px-5 py-3 font-semibold">Thời gian</th>
                <th className="px-5 py-3 font-semibold">Loại</th>
                <th className="px-5 py-3 font-semibold">Chi tiết</th>
                <th className="px-5 py-3 font-semibold">Quyết định</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((e) => (
                <tr key={e.id} className="transition-colors hover:bg-cream/60">
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-xs tabular-nums text-sub">{new Date(e.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="whitespace-nowrap px-5 py-3 font-medium text-ink">{EVENT_LABEL[e.type]}</td>
                  <td className="px-5 py-3 text-ink [overflow-wrap:anywhere]">{describeEvent(e)}</td>
                  <td className="whitespace-nowrap px-5 py-3">
                    {e.decision ? (
                      <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', DECISION_META[e.decision].cls)}>
                        {DECISION_META[e.decision].label}
                      </span>
                    ) : e.type === 'tool_call' ? (
                      <span className="rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold text-red">Không bảo vệ</span>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-6 text-center text-sm text-sub">Không có sự kiện nào khớp bộ lọc.</p>
        )}
      </Card>
      <Pagination page={page} total={total} pageSize={PAGE_SIZE} onPage={(p) => { setState('loading'); setPage(p); }} />
    </>
  );
}
