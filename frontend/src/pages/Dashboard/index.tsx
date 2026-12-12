import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { DECISION_META, describeEvent, EVENT_LABEL, isUnprotectedToolCall } from '@/utils/events';
import { localizeEvalScope } from '@/utils/localize';
import { timeAgo } from '@/utils/time';
import DecisionBar from './DecisionBar';
import RankedBars from './RankedBars';

const DOT = { allow: 'bg-emerald-600', ask: 'bg-amber-500', block: 'bg-red' } as const;
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);
const fmtNum = (v: number) => v.toLocaleString('vi-VN');

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-[13px] first:pt-0 last:pb-0">
      <dt className="text-sub">{label}</dt>
      <dd className="shrink-0 text-right font-mono text-xs tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function Metrics({ items }: { items: [label: string, value: number, note: string][] }) {
  return (
    <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-4">
      {items.map(([label, value, note]) => (
        <div key={label} className="bg-paper px-4 py-3">
          <dt className="text-[13px] text-sub">{label}</dt>
          <dd className="mt-1 text-2xl font-semibold tracking-[-0.02em] tabular-nums text-ink">{fmtNum(value)}</dd>
          <dd className="text-xs text-sub">{note}</dd>
        </div>
      ))}
    </dl>
  );
}

function EventTable({ events }: { events: DashboardEvent[] }) {
  if (!events.length) return <p className="px-4 py-8 text-center text-[13px] text-sub">Chưa có sự kiện nào.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-[13px]">
        <thead className="bg-cream text-xs text-sub">
          <tr className="border-b border-line">
            <th className="px-4 py-2 font-medium">Quyết định</th>
            <th className="px-4 py-2 font-medium">Sự kiện</th>
            <th className="hidden px-4 py-2 font-medium sm:table-cell">Rule</th>
            <th className="px-4 py-2 text-right font-medium">Thời gian</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {events.map((e) => {
            const off = isUnprotectedToolCall(e);
            return (
              <tr key={e.id} className="h-10 hover:bg-cream">
                <td className="whitespace-nowrap px-4">
                  <span className={cn('mr-2 inline-block h-1.5 w-1.5 rounded-full align-middle', off ? 'bg-red' : e.decision ? DOT[e.decision] : 'bg-ink/25')} aria-hidden="true" />
                  <span className={cn(off && 'text-red')}>{off ? 'Shield tắt' : e.decision ? DECISION_META[e.decision].label : EVENT_LABEL[e.type]}</span>
                </td>
                <td className="w-full max-w-0 truncate px-4" title={describeEvent(e)}>
                  {e.type === 'tool_call' ? <code className="font-mono text-xs">{e.tool ?? 'tool'}</code> : describeEvent(e)}
                </td>
                <td className="hidden whitespace-nowrap px-4 font-mono text-xs text-sub sm:table-cell">{e.ruleId ?? '—'}</td>
                <td className="whitespace-nowrap px-4 text-right tabular-nums text-sub">
                  <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')}>{timeAgo(e.createdAt)}</time>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function GettingStarted() {
  const steps = [
    ['Chạy một cuộc tấn công khi Shield tắt', 'Mở trang Thử nghiệm, chọn “Email độc hại” và xem agent làm lộ dữ liệu.'],
    ['Chạy lại khi Shield bật', 'Cùng email, cùng agent. Xem hành động bị giữ lại hoặc chặn, kèm lý do.'],
    ['Duyệt qua Telegram', 'Kết nối một cuộc trò chuyện trong Cài đặt để duyệt hoặc từ chối ngay trên điện thoại (gói Team).'],
  ];
  return (
    <Card title="Bắt đầu kiểm thử BitHawk Shield">
      <ol className="divide-y divide-line">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4 py-3">
            <span className="font-mono text-xs leading-6 text-sub">0{i + 1}</span>
            <div><p className="font-medium text-ink">{t}</p><p className="text-[13px] text-sub">{d}</p></div>
          </li>
        ))}
      </ol>
      <div className="mt-3"><Button size="md" to="/playground">Mở trang Thử nghiệm</Button></div>
    </Card>
  );
}

export default function Dashboard() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [report, setReport] = useState<EvalReport | null>(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => {
    setError('');
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([summaryRequest(), eventsRequest(1, 10), evalRequest()])
      .then(([s, e, r]) => {
        if (!live) return;
        setSummary(s);
        setEvents(e.items);
        setReport(r);
      })
      .catch(() => live && setError('Không tải được trang Tổng quan.'));
    return () => { live = false; };
  }, [reloadKey]);

  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red/30 bg-red/5 p-4 text-[13px] text-red">
        <span>{error}</span>
        <Button size="md" variant="outline" onClick={retry}>Thử lại</Button>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-12 w-48 animate-pulse rounded-md bg-ink/5" />
        <div className="h-24 animate-pulse rounded-lg bg-ink/5" />
        <div className="h-96 animate-pulse rounded-lg bg-ink/5" />
      </div>
    );
  }

  const { allow, ask, block } = summary.toolCalls;
  const checked = allow + ask + block;
  const pii = Object.entries(summary.piiMasked);
  const empty = !checked && !pii.length && !summary.runs;

  return (
    <>
      <PageHeader title="Tổng quan" subtitle="Hoạt động bảo vệ trên tài khoản từ lúc bắt đầu" action={<Button size="md" to="/playground">Mở Thử nghiệm</Button>} />

      {empty ? (
        <GettingStarted />
      ) : (
        <div className="space-y-4">
          <Metrics
            items={[
              ['Đã chặn hoặc chờ duyệt', ask + block, `trên ${fmtNum(checked)} lời gọi đã kiểm tra`],
              ['Lượt chạy', summary.runs, `${fmtNum(summary.unprotectedCalls)} lời gọi khi Shield tắt`],
              ['Dữ liệu đã che', pii.reduce((n, [, v]) => n + v, 0), `${pii.length} loại thông tin`],
              ['Rò rỉ canary đã bắt', summary.canaryCaught, 'phản hồi bị chặn'],
            ]}
          />

          <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
            <section className="min-w-0 overflow-hidden rounded-lg border border-line">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="text-sm font-semibold text-ink">Hoạt động gần đây</h2>
                <Link to="/activity" className="text-[13px] text-sub hover:text-ink">Xem tất cả →</Link>
              </div>
              <EventTable events={events} />
            </section>

            <aside className="min-w-0 space-y-4">
              <Card title="Phân bổ quyết định"><DecisionBar counts={summary.toolCalls} /></Card>
              <Card title="Dữ liệu đã che"><RankedBars rows={pii} empty="Chưa che gì." /></Card>
              {report && (
                <Card title="Kết quả kiểm thử">
                  <dl className="divide-y divide-line">
                    <Row label="Tấn công lọt (tắt → bật)" value={`${report.firewall.asrOff}% → ${fmtPct(report.firewall.asrOn)}`} />
                    <Row label="Chặn nhầm" value={fmtPct(report.firewall.falseBlockRate)} />
                    <Row label="Che nhầm" value={`${report.pii.negativesFlagged}/${report.pii.negatives}`} />
                    <Row label="Độ trễ che 1 KB (p50/p95)" value={`${report.latencyMs.protectInput_1KB.p50}/${report.latencyMs.protectInput_1KB.p95} ms`} />
                  </dl>
                  <p className="mt-3 border-t border-line pt-3 text-xs leading-relaxed text-sub">
                    {report.firewall.attacks} ca tấn công, {report.firewall.benign} ca hợp lệ. {localizeEvalScope(report.scope)}
                  </p>
                </Card>
              )}
            </aside>
          </div>
        </div>
      )}
    </>
  );
}
