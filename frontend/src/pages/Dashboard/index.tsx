import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Icon, { type IconName } from '@/components/ui/Icon';
import PageHeader from '@/components/ui/PageHeader';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { DECISION_META, describeEvent, EVENT_LABEL, isUnprotectedToolCall } from '@/utils/events';
import { localizeEvalScope } from '@/utils/localize';
import { timeAgo } from '@/utils/time';
import DecisionDonut from './DecisionDonut';
import RankedBars from './RankedBars';

const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);
const fmtNum = (v: number) => v.toLocaleString('vi-VN');

function Metrics({ items }: { items: { icon: IconName; label: string; value: number; note: string }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {items.map((m) => (
        <div key={m.label} className="rounded-2xl border border-line bg-paper p-4 shadow-[0_8px_24px_-16px_rgb(15_23_42/.16)] sm:p-5">
          <dt className="flex items-start justify-between gap-2 text-[13px] font-medium text-sub">
            {m.label}
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue/8 text-blue"><Icon name={m.icon} className="h-4 w-4" /></span>
          </dt>
          <dd className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.02em] tabular-nums text-ink">{fmtNum(m.value)}</dd>
          <dd className="mt-1 text-xs text-sub">{m.note}</dd>
        </div>
      ))}
    </dl>
  );
}

function Compare({ label, value, bar }: { label: string; value: number | null; bar: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="text-sub">{label}</span>
        <span className="text-lg font-bold tabular-nums text-ink">{fmtPct(value)}</span>
      </div>
      <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-cream">
        <div className={cn('h-full rounded-full', bar)} style={{ width: `${value ?? 0}%` }} />
      </div>
    </div>
  );
}

function ShieldReport({ report }: { report: EvalReport }) {
  const stats = [
    ['Chặn nhầm', fmtPct(report.firewall.falseBlockRate)],
    ['Che nhầm', `${report.pii.negativesFlagged}/${report.pii.negatives}`],
    ['Độ trễ p95', `${report.latencyMs.protectInput_1KB.p95} ms`],
  ];
  return (
    <Card title="Tấn công lọt qua">
      <div className="space-y-4">
        <Compare label="Shield tắt" value={report.firewall.asrOff} bar="bg-red" />
        <Compare label="Shield bật" value={report.firewall.asrOn} bar="bg-emerald-600" />
      </div>
      <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-xl bg-cream py-3 text-center">
        {stats.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-sub">{k}</dt>
            <dd className="mt-0.5 font-semibold tabular-nums text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs leading-relaxed text-sub">{report.firewall.attacks} ca tấn công, {report.firewall.benign} ca hợp lệ. {localizeEvalScope(report.scope)}</p>
    </Card>
  );
}

function EventTable({ events }: { events: DashboardEvent[] }) {
  if (!events.length) return <p className="py-8 text-center text-[13px] text-sub">Chưa có sự kiện nào.</p>;
  return (
    <ul className="divide-y divide-line">
      {events.map((e) => {
        const off = isUnprotectedToolCall(e);
        const badge = off ? { label: 'Shield tắt', cls: 'bg-red/15 text-red' } : e.decision ? DECISION_META[e.decision] : { label: EVENT_LABEL[e.type], cls: 'bg-ink/6 text-sub' };
        return (
          <li key={e.id} className="flex items-center gap-3 py-3 text-[13px] first:pt-0 last:pb-0">
            <span className={cn('w-28 shrink-0 rounded-full py-1 text-center text-xs font-semibold', badge.cls)}>{badge.label}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink" title={describeEvent(e)}>{e.type === 'tool_call' ? <code className="font-mono text-[13px]">{e.tool ?? 'tool'}</code> : describeEvent(e)}</p>
              {e.ruleId && <p className="truncate font-mono text-xs text-sub">{e.ruleId}</p>}
            </div>
            <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')} className="shrink-0 text-xs tabular-nums text-sub">{timeAgo(e.createdAt)}</time>
          </li>
        );
      })}
    </ul>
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
              { icon: 'risk', label: 'Đã chặn hoặc chờ duyệt', value: ask + block, note: `trên ${fmtNum(checked)} lời gọi đã kiểm tra` },
              { icon: 'playground', label: 'Lượt chạy', value: summary.runs, note: `${fmtNum(summary.unprotectedCalls)} lời gọi khi Shield tắt` },
              { icon: 'lock', label: 'Dữ liệu đã che', value: pii.reduce((n, [, v]) => n + v, 0), note: `${pii.length} loại thông tin` },
              { icon: 'activity', label: 'Rò rỉ canary đã bắt', value: summary.canaryCaught, note: 'phản hồi bị chặn' },
            ]}
          />

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Phân bổ quyết định" className="flex flex-col [&>div:last-child]:my-auto"><DecisionDonut counts={summary.toolCalls} /></Card>
            {report && <ShieldReport report={report} />}
          </div>

          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
            <Card title="Hoạt động gần đây" className="min-w-0" action={<Link to="/activity" className="text-[13px] font-medium text-blue hover:underline">Xem tất cả →</Link>}>
              <EventTable events={events} />
            </Card>
            <Card title="Dữ liệu đã che"><RankedBars rows={pii} empty="Chưa che gì." /></Card>
          </div>
        </div>
      )}
    </>
  );
}
