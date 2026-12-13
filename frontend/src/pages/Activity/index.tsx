import { Fragment, useEffect, useState } from 'react';
import { eventsRequest } from '@/api-requests/dashboard.requests';
import OwaspTags from '@/components/OwaspTags';
import TraceReplayModal from '@/components/TraceReplayModal';
import Button from '@/components/ui/Button';
import { EVENT_OWASP, owaspForRule } from '@/constants/owasp';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import { cn } from '@/lib/utils';
import type { DashboardEvent } from '@/types/dashboard';
import type { Decision } from '@/types/playground';
import { approvalDecisionMeta, DECISION_META, describeEvent, EVENT_LABEL, isUnprotectedToolCall, RISK_VI } from '@/utils/events';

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
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [replayRunId, setReplayRunId] = useState<string | null>(null);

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
      <PageHeader title="Hoạt động" subtitle="Mọi quyết định Shield đã đưa ra trong các lượt chạy của bạn. Nhấn vào từng dòng để xem chi tiết kỹ thuật." />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo quyết định">
          {FILTERS.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={decision === f.value}
              onClick={() => { setState('loading'); setExpandedId(null); setDecision(f.value); setPage(1); }}
              className={cn(
                'rounded-full border px-4 py-1.5 text-sm font-medium transition-colors',
                decision === f.value ? 'border-ink bg-ink text-cream' : 'border-line bg-paper text-sub hover:border-ink hover:text-ink',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        {state === 'ready' && (
          <p className="text-xs font-medium tabular-nums text-sub">
            {total.toLocaleString('vi-VN')} sự kiện
          </p>
        )}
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
              <div key={i} className="my-2 h-10 animate-pulse rounded-lg bg-ink/5" />
            ))}
          </div>
        ) : items.length ? (
          <>
            <p className="border-b border-line bg-cream/40 px-4 py-2 text-xs text-sub sm:hidden">Vuốt ngang bảng để xem đầy đủ chi tiết và quyết định →</p>
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line bg-cream/70 text-xs font-medium text-sub">
                <tr>
                  <th className="w-10 px-2.5 py-3 sm:px-3" aria-label="Mở rộng" />
                  <th className="px-3 py-3 font-semibold sm:px-4">Thời gian</th>
                  <th className="px-3 py-3 font-semibold sm:px-4">Loại</th>
                  <th className="px-3 py-3 font-semibold sm:px-4">Chi tiết</th>
                  <th className="px-3 py-3 font-semibold sm:px-4">Quyết định</th>
                </tr>
              </thead>
            <tbody className="divide-y divide-line">
              {items.map((e) => {
                const open = expandedId === e.id;
                const reason = typeof e.detail?.reason === 'string' ? e.detail.reason : '';
                return (
                  <Fragment key={e.id}>
                    <tr className={cn('transition-colors hover:bg-cream/60', open && 'bg-cream/50')}>
                      <td className="px-2.5 py-3 sm:px-3">
                        <button
                          type="button"
                          aria-expanded={open}
                          aria-label={open ? 'Thu gọn chi tiết sự kiện' : 'Xem chi tiết sự kiện'}
                          onClick={() => setExpandedId(open ? null : e.id)}
                          className="grid h-7 w-7 place-items-center rounded-md text-sub transition-colors hover:bg-ink/5 hover:text-ink"
                        >
                          <svg
                            className={cn('h-4 w-4 transition-transform duration-200', open && 'rotate-90')}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-[13px] tabular-nums text-sub sm:px-4">{new Date(e.createdAt).toLocaleString('vi-VN')}</td>
                      <td className="whitespace-nowrap px-3 py-3 font-medium text-ink sm:px-4">{EVENT_LABEL[e.type]}</td>
                      <td className="px-3 py-3 text-ink [overflow-wrap:anywhere] sm:px-4">{describeEvent(e)}</td>
                      <td className="whitespace-nowrap px-3 py-3 sm:px-4">
                        {isUnprotectedToolCall(e) ? (
                          <span className="rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold text-red">Không bảo vệ</span>
                        ) : e.type === 'approval' ? (
                          (() => {
                            const meta = approvalDecisionMeta(e.detail);
                            return <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', meta.cls)}>{meta.label}</span>;
                          })()
                        ) : e.decision ? (
                          <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', DECISION_META[e.decision].cls)}>
                            {DECISION_META[e.decision].label}
                          </span>
                        ) : (
                          <span className="text-xs text-sub">—</span>
                        )}
                      </td>
                    </tr>
                    {open && (
                      <tr className="bg-cream/60">
                        <td colSpan={5} className="px-5 py-4">
                          <div className="space-y-3 text-xs">
                            <div className="flex flex-wrap gap-2">
                              {e.tool && (
                                <span className="rounded-md border border-line bg-paper px-2 py-1 font-mono text-ink">
                                  tool: {e.tool}
                                </span>
                              )}
                              {e.risk && (
                                <span className="rounded-md border border-line bg-paper px-2 py-1 font-mono text-ink">
                                  rủi ro: {RISK_VI[e.risk as keyof typeof RISK_VI] ?? e.risk}
                                </span>
                              )}
                              {e.ruleId && (
                                <span className="rounded-md border border-line bg-paper px-2 py-1 font-mono text-blue">
                                  rule: {e.ruleId}
                                </span>
                              )}
                              <OwaspTags ids={e.type === 'tool_call' ? owaspForRule(e.ruleId, e.decision) : (EVENT_OWASP[e.type] ?? [])} />
                              <span className="rounded-md border border-line bg-paper px-2 py-1 font-mono text-sub">
                                run: {e.runId.slice(0, 8)}
                              </span>
                              {e.run && (
                                <span className={cn('rounded-md border px-2 py-1 font-mono font-semibold', e.run.shieldOn ? 'border-blue/30 bg-blue/5 text-blue' : 'border-red/30 bg-red/5 text-red')}>
                                  {e.run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setReplayRunId(e.runId)}
                                className="rounded-md border border-blue/40 bg-blue/5 px-2 py-1 text-xs font-medium text-blue transition-colors hover:bg-blue/10"
                              >
                                Phát lại trace
                              </button>
                            </div>
                            {e.run?.prompt && (
                              <p className="rounded-md border border-line bg-paper px-2.5 py-1.5 text-xs text-sub">
                                <strong className="text-ink">Prompt:</strong> {e.run.prompt}
                              </p>
                            )}
                            {reason && <p className="text-sm text-ink">{reason}</p>}
                            {e.detail && Object.keys(e.detail).length > 0 && (
                              <pre className="overflow-x-auto rounded-lg border border-line bg-paper p-3 font-mono text-[13px] leading-6 text-sub">
                                {JSON.stringify(e.detail, null, 2)}
                              </pre>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          </>
        ) : (
          <p className="p-6 text-center text-sm text-sub">Không có sự kiện nào khớp bộ lọc.</p>
        )}
      </Card>
      <Pagination page={page} total={total} pageSize={PAGE_SIZE} onPage={(p) => { setState('loading'); setExpandedId(null); setPage(p); }} />
      {replayRunId && <TraceReplayModal runId={replayRunId} onClose={() => setReplayRunId(null)} />}
    </>
  );
}
