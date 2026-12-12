import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import { useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { describeEvent } from '@/utils/events';
import { timeAgo } from '@/utils/time';
import DecisionBar from './DecisionBar';
import RankedBars from './RankedBars';

const DOT: Record<string, string> = { allow: 'bg-emerald-600', ask: 'bg-amber-500', block: 'bg-red' };
const DECISION_LABEL: Record<string, string> = { allow: 'Cho phép', ask: 'Cần duyệt', block: 'Đã chặn' };
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between border-b border-line pb-2">
        <h2 className="text-sm font-semibold text-sub">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2 text-sm">
      <dt className="text-sub">{label}{note && <span className="block text-xs">{note}</span>}</dt>
      <dd className="text-right font-medium tabular-nums text-ink">{value}</dd>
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
    <div className="border-y border-line py-8">
      <h2 className="text-lg font-semibold text-ink">Chưa có gì được kiểm tra</h2>
      <ol className="mt-5 space-y-5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-sm font-semibold tabular-nums text-ink">{i + 1}</span>
            <div><p className="font-medium text-ink">{t}</p><p className="text-sm text-sub">{d}</p></div>
          </li>
        ))}
      </ol>
      <div className="mt-6"><Button size="md" to="/playground">Mở trang Thử nghiệm</Button></div>
    </div>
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
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/30 bg-red/5 p-5 text-sm text-red">
        <span>{error}</span>
        <Button size="md" variant="outline" onClick={retry}>Thử lại</Button>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="space-y-8" aria-busy="true">
        <div className="h-14 w-64 animate-pulse rounded-xl bg-ink/5" />
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-8">
            <div className="h-28 w-72 animate-pulse rounded-xl bg-ink/5" />
            <div className="h-16 animate-pulse rounded-xl bg-ink/5" />
            <div className="h-56 animate-pulse rounded-xl bg-ink/5" />
          </div>
          <div className="space-y-8">
            <div className="h-32 animate-pulse rounded-xl bg-ink/5" />
            <div className="h-44 animate-pulse rounded-xl bg-ink/5" />
          </div>
        </div>
      </div>
    );
  }

  const { allow, ask, block } = summary.toolCalls;
  const checked = allow + ask + block;
  const stopped = ask + block;
  const pii = Object.entries(summary.piiMasked);
  const first = user?.name.trim().split(/\s+/).slice(-1)[0] ?? '';

  return (
    <>
      <PageHeader title={`Xin chào, ${first}`} subtitle="Toàn bộ hoạt động trên tài khoản của bạn từ lúc bắt đầu." action={<Button size="md" to="/playground">Mở Thử nghiệm</Button>} />

      {!checked && !pii.length && !summary.runs ? (
        <GettingStarted />
      ) : (
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-10">
            <section aria-label="Số liệu chính">
              <p className="text-sm text-sub">Hành động Shield đã chặn hoặc giữ lại chờ duyệt</p>
              <p className="mt-1 text-6xl font-semibold leading-[1.2] tracking-tight tabular-nums text-ink">{stopped.toLocaleString('vi-VN')}</p>
              <p className="mt-3 text-sm text-sub">trên tổng {checked.toLocaleString('vi-VN')} lời gọi tool đã kiểm tra qua {summary.runs.toLocaleString('vi-VN')} lượt chạy.</p>
            </section>

            <Section title="Quyết định"><DecisionBar counts={summary.toolCalls} /></Section>

            <Section title="Hoạt động gần đây" aside={<Link to="/activity" className="text-sm font-medium text-blue hover:underline">Xem tất cả</Link>}>
              {events.length ? (
                <ul className="divide-y divide-line">
                  {events.map((e) => {
                    const unprotected = !e.decision && e.type === 'tool_call';
                    return (
                      <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', e.decision ? DOT[e.decision] : unprotected ? 'bg-red/60' : 'bg-ink/30')} aria-hidden="true" />
                        <span className={cn('w-20 shrink-0 text-xs font-medium', unprotected ? 'text-red' : 'text-sub')}>
                          {e.decision ? DECISION_LABEL[e.decision] : unprotected ? 'Shield tắt' : 'Thông tin'}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-ink">{describeEvent(e)}</span>
                        <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')} className="shrink-0 text-xs tabular-nums text-sub">{timeAgo(e.createdAt)}</time>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="text-sm text-sub">Chưa có sự kiện nào.</p>}
            </Section>
          </div>

          <aside className="space-y-10">
            <Section title="Dữ liệu nhạy cảm đã che"><RankedBars rows={pii} empty="Chưa che gì." /></Section>

            <Section title="Khác">
              <dl className="divide-y divide-line">
                <Row label="Rò rỉ canary đã bắt" value={summary.canaryCaught} />
                <Row label="Lời gọi khi Shield tắt" value={summary.unprotectedCalls} note="Không kiểm tra, để so sánh" />
              </dl>
            </Section>

            {report && (
              <Section title="Kết quả đo được">
                <dl className="divide-y divide-line">
                  <Row label="Tấn công lọt qua" note={`${report.firewall.attacks} ca`} value={`${report.firewall.asrOff}% → ${fmtPct(report.firewall.asrOn)}`} />
                  <Row label="Lời gọi bình thường bị chặn" note={`${report.firewall.benign} ca`} value={fmtPct(report.firewall.falseBlockRate)} />
                  <Row label="Văn bản vô hại bị che nhầm" note={`${report.pii.negatives} mẫu`} value={`${report.pii.negativesFlagged}/${report.pii.negatives}`} />
                  {report.outputGuard && (
                    <Row
                      label="Output Guard (MARKDOWN_1)"
                      note={`${report.outputGuard.attacks} tấn công · ${report.outputGuard.falsePositives} báo nhầm`}
                      value={`${report.outputGuard.blocked}/${report.outputGuard.attacks} đã chặn`}
                    />
                  )}
                  <Row label="Thời gian che dữ liệu, 1 KB" note="p50 / p95" value={`${report.latencyMs.protectInput_1KB.p50} / ${report.latencyMs.protectInput_1KB.p95} ms`} />
                </dl>
                {report.owasp && (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="mb-2 text-xs font-semibold text-ink">Phủ chuẩn OWASP 2026 (ASR khi bật Shield)</p>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {Object.entries(report.owasp).map(([code, v]) => (
                        <div key={code} className="flex items-center justify-between rounded-md border border-line bg-paper px-2 py-1 font-mono">
                          <span className="font-semibold text-ink">{code}</span>
                          <span className="text-sub">{`${v.blocked}/${v.attacks} (${fmtPct(v.asrOn)})`}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <p className="mt-3 text-xs leading-relaxed text-sub">{report.scope}</p>
              </Section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
