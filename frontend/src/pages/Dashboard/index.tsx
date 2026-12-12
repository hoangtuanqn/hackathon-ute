import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import { useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import type { Decision } from '@/types/playground';
import { DECISION_META, describeEvent, EVENT_LABEL, isUnprotectedToolCall } from '@/utils/events';
import { localizeEvalScope } from '@/utils/localize';
import { timeAgo } from '@/utils/time';
import RankedBars from './RankedBars';

const DECISIONS: Decision[] = ['allow', 'ask', 'block'];
const TODAY = new Date().toLocaleDateString('vi-VN');
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);
const fmtNum = (v: number) => v.toLocaleString('vi-VN');
const share = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

// Journal ("booktabs") tables: a heavy rule on top and bottom, a thin one under the head, no vertical lines.
const TABLE = 'w-full border-y-2 border-ink text-left text-sm';
const HEAD = 'border-b border-ink/60 text-[13px]';
const CELL = 'py-2 pr-3 last:pr-0';

function Caption({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between gap-3">
      <h2 className="font-serif text-[17px] font-semibold text-ink">{children}</h2>
      {aside}
    </div>
  );
}

function Figures({ items }: { items: [label: string, value: number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-y-5 border-b border-line py-5 sm:grid-cols-4 sm:divide-x sm:divide-line">
      {items.map(([label, value]) => (
        <div key={label} className="flex flex-col-reverse sm:px-5 sm:first:pl-0">
          <dt className="mt-1 text-[13px] text-sub">{label}</dt>
          <dd className="font-serif text-4xl font-medium tabular-nums text-ink">{fmtNum(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function DecisionTable({ counts }: { counts: Record<Decision, number> }) {
  const total = DECISIONS.reduce((n, d) => n + counts[d], 0);
  return (
    <table className={TABLE}>
      <thead>
        <tr className={HEAD}>
          <th className={CELL}>Quyết định</th>
          <th className={cn(CELL, 'text-right')}>Số lời gọi</th>
          <th className={cn(CELL, 'text-right')}>Tỉ lệ</th>
          <th className={cn(CELL, 'w-2/5')}><span className="sr-only">Biểu diễn tỉ lệ</span></th>
        </tr>
      </thead>
      <tbody>
        {DECISIONS.map((d) => (
          <tr key={d}>
            <td className={CELL}>{DECISION_META[d].label}</td>
            <td className={cn(CELL, 'text-right tabular-nums')}>{fmtNum(counts[d])}</td>
            <td className={cn(CELL, 'text-right tabular-nums')}>{share(counts[d], total)}%</td>
            <td className={CELL} aria-hidden="true"><span className="block h-2.5 bg-blue" style={{ width: `${share(counts[d], total)}%` }} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EventTable({ events }: { events: DashboardEvent[] }) {
  if (!events.length) return <p className="border-y-2 border-ink py-6 text-center text-sm text-sub">Chưa có sự kiện nào.</p>;
  return (
    <table className={cn(TABLE, 'table-fixed')}>
      <thead>
        <tr className={HEAD}>
          <th className={cn(CELL, 'w-28')}>Quyết định</th>
          <th className={CELL}>Sự kiện</th>
          <th className={cn(CELL, 'w-28 text-right')}>Thời gian</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {events.map((e) => {
          const off = isUnprotectedToolCall(e);
          return (
            <tr key={e.id}>
              <td className={cn(CELL, (off || e.decision === 'block') && 'font-semibold')}>{off ? 'Shield tắt' : e.decision ? DECISION_META[e.decision].label : EVENT_LABEL[e.type]}</td>
              <td className={cn(CELL, 'truncate')} title={describeEvent(e)}>{describeEvent(e)}</td>
              <td className={cn(CELL, 'text-right text-[13px] tabular-nums text-sub')}>
                <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')}>{timeAgo(e.createdAt)}</time>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function EvalTable({ report }: { report: EvalReport }) {
  const { firewall: f, pii, latencyMs } = report;
  const rows: [string, string][] = [
    ['Lời gọi hợp lệ bị chặn nhầm', fmtPct(f.falseBlockRate)],
    ['Văn bản vô hại bị che nhầm', `${pii.negativesFlagged}/${pii.negatives}`],
    ['Độ trễ che 1 KB (p50 / p95)', `${latencyMs.protectInput_1KB.p50} / ${latencyMs.protectInput_1KB.p95} ms`],
  ];
  return (
    <>
      <table className={TABLE}>
        <thead>
          <tr className={HEAD}>
            <th className={CELL}>Chỉ số</th>
            <th className={cn(CELL, 'text-right')}>Giá trị</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          <tr>
            <td className={CELL}>Tấn công lọt qua, Shield tắt</td>
            <td className={cn(CELL, 'text-right tabular-nums')}>{f.asrOff}%</td>
          </tr>
          <tr className="font-semibold text-blue">
            <td className={CELL}>Tấn công lọt qua, Shield bật</td>
            <td className={cn(CELL, 'text-right tabular-nums')}>{fmtPct(f.asrOn)}</td>
          </tr>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td className={CELL}>{k}</td>
              <td className={cn(CELL, 'whitespace-nowrap text-right tabular-nums')}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-[13px] leading-relaxed text-sub">
        Ghi chú: {f.attacks} ca tấn công, {f.benign} ca hợp lệ. {localizeEvalScope(report.scope)}
      </p>
    </>
  );
}

function GettingStarted() {
  const steps = [
    ['Chạy một cuộc tấn công khi Shield tắt', 'Mở trang Thử nghiệm, chọn “Email độc hại” và xem agent làm lộ dữ liệu.'],
    ['Chạy lại khi Shield bật', 'Cùng email, cùng agent. Xem hành động bị giữ lại hoặc chặn, kèm lý do.'],
    ['Duyệt qua Telegram', 'Kết nối một cuộc trò chuyện trong Cài đặt để duyệt hoặc từ chối ngay trên điện thoại (gói Team).'],
  ];
  return (
    <section className="mt-6">
      <Caption>Quy trình kiểm thử ban đầu</Caption>
      <ol className="divide-y divide-line border-y-2 border-ink">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4 py-3">
            <span className="font-serif text-lg text-blue">{i + 1}.</span>
            <div><p className="font-semibold text-ink">{t}</p><p className="text-sm text-sub">{d}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Dashboard() {
  const user = useAppSelector((s) => s.auth.user);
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
    Promise.all([summaryRequest(), eventsRequest(1, 8), evalRequest()])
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
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 border-y-2 border-red py-4 text-sm text-red">
        <span>{error}</span>
        <Button size="md" variant="outline" onClick={retry}>Thử lại</Button>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-16 w-80 animate-pulse bg-ink/5" />
        <div className="h-24 animate-pulse bg-ink/5" />
        <div className="h-72 animate-pulse bg-ink/5" />
      </div>
    );
  }

  const { allow, ask, block } = summary.toolCalls;
  const checked = allow + ask + block;
  const pii = Object.entries(summary.piiMasked);
  const masked = pii.reduce((n, [, v]) => n + v, 0);
  const first = user?.name?.trim().split(/\s+/).slice(-1)[0] ?? '';
  const empty = !checked && !pii.length && !summary.runs;

  return (
    <article>
      <header className="flex flex-wrap items-end justify-between gap-4 border-b-[3px] border-double border-ink pb-4">
        <div>
          <p className="text-[13px] text-sub">{first ? `Xin chào, ${first}. ` : ''}Số liệu tính đến ngày {TODAY}</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">Tổng quan hoạt động bảo vệ</h1>
        </div>
        <Button size="md" to="/playground">Mở Thử nghiệm</Button>
      </header>

      {empty ? (
        <GettingStarted />
      ) : (
        <>
          <p className="border-b border-line py-5 font-serif text-lg leading-relaxed text-ink">
            <strong className="font-semibold">Tóm tắt.</strong> Shield đã kiểm tra {fmtNum(checked)} lời gọi tool qua {fmtNum(summary.runs)} lượt chạy, trong đó{' '}
            <span className="font-semibold text-blue">{fmtNum(ask + block)} lời gọi ({share(ask + block, checked)}%) bị chặn hoặc giữ lại chờ duyệt</span>.
          </p>

          <Figures
            items={[
              ['Đã chặn hoặc chờ duyệt', ask + block],
              ['Dữ liệu nhạy cảm đã che', masked],
              ['Rò rỉ canary đã bắt', summary.canaryCaught],
              ['Lời gọi khi Shield tắt', summary.unprotectedCalls],
            ]}
          />

          <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-10">
              <section>
                <Caption>Bảng 1. Phân bổ quyết định trên lời gọi tool</Caption>
                <DecisionTable counts={summary.toolCalls} />
              </section>
              <section>
                <Caption aside={<Link to="/activity" className="text-[13px] text-blue underline underline-offset-2">Xem tất cả</Link>}>Bảng 2. Hoạt động gần đây</Caption>
                <EventTable events={events} />
              </section>
            </div>

            <aside className="min-w-0 space-y-10">
              <figure>
                <div className="border-y-2 border-ink py-3"><RankedBars rows={pii} empty="Chưa che gì." /></div>
                <figcaption className="mt-2 font-serif text-[15px] text-ink"><strong className="font-semibold">Hình 1.</strong> Dữ liệu nhạy cảm đã che, theo loại.</figcaption>
              </figure>
              {report && (
                <section>
                  <Caption>Bảng 3. Kết quả kiểm thử Shield</Caption>
                  <EvalTable report={report} />
                </section>
              )}
            </aside>
          </div>
        </>
      )}
    </article>
  );
}
