import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import TraceReplayModal from '@/components/TraceReplayModal';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import { useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { describeEvent, isUnprotectedToolCall } from '@/utils/events';
import { localizeEvalScope } from '@/utils/localize';
import { timeAgo } from '@/utils/time';
import DecisionBar from './DecisionBar';
import RankedBars from '@/components/ui/RankedBars';

const DOT: Record<string, string> = { allow: 'bg-emerald-500', ask: 'bg-amber-500', block: 'bg-red' };
const DECISION_LABEL: Record<string, string> = { allow: 'Cho phép', ask: 'Cần duyệt', block: 'Đã chặn' };
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-paper p-5 sm:p-6">
      <div className="mb-4 flex items-baseline justify-between gap-3 border-b border-line pb-3">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm first:pt-0 last:pb-0">
      <dt className="text-sub">{label}{note && <span className="mt-0.5 block text-[13px] leading-snug text-sub">{note}</span>}</dt>
      <dd className="shrink-0 text-right font-medium tabular-nums text-ink">{value}</dd>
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
    <div className="rounded-xl border border-line bg-paper p-6 sm:p-8">
      <h2 className="font-display text-lg font-semibold tracking-[-0.01em] text-ink">Bắt đầu kiểm thử BitHawk Shield</h2>
      <p className="mt-1 text-sm text-sub">Chưa có lượt chạy nào trên tài khoản của bạn. Thực hiện 3 bước sau để thấy Shield hoạt động:</p>
      <ol className="mt-6 space-y-5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-cream text-sm font-semibold tabular-nums text-ink">{i + 1}</span>
            <div><p className="font-medium text-ink">{t}</p><p className="mt-0.5 text-sm text-sub">{d}</p></div>
          </li>
        ))}
      </ol>
      <div className="mt-7"><Button size="md" to="/playground">Mở trang Thử nghiệm</Button></div>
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
  const [replayRunId, setReplayRunId] = useState<string | null>(null);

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
      <div className="space-y-6" aria-busy="true">
        <div className="h-14 w-64 animate-pulse rounded-xl bg-ink/5" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <div className="h-36 animate-pulse rounded-xl border border-line bg-paper" />
            <div className="h-32 animate-pulse rounded-xl border border-line bg-paper" />
            <div className="h-56 animate-pulse rounded-xl border border-line bg-paper" />
          </div>
          <div className="space-y-6">
            <div className="h-36 animate-pulse rounded-xl border border-line bg-paper" />
            <div className="h-52 animate-pulse rounded-xl border border-line bg-paper" />
          </div>
        </div>
      </div>
    );
  }

  const { allow, ask, block } = summary.toolCalls;
  const checked = allow + ask + block;
  const stopped = ask + block;
  const pii = Object.entries(summary.piiMasked);
  const first = user?.name?.trim().split(/\s+/).slice(-1)[0] ?? '';

  return (
    <>
      <PageHeader
        title={first ? `Xin chào, ${first}` : 'Tổng quan'}
        subtitle="Toàn bộ hoạt động bảo vệ trên tài khoản của bạn từ lúc bắt đầu."
        action={<Button size="md" to="/playground">Mở Thử nghiệm</Button>}
      />

      {!checked && !pii.length && !summary.runs ? (
        <GettingStarted />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <section aria-label="Số liệu chính" className="rounded-xl border border-line border-t-[3px] border-t-blue bg-paper p-5 sm:p-6">
              <p className="text-sm font-medium text-sub">Hành động Shield đã chặn hoặc giữ lại chờ duyệt</p>
              <p className="mt-1.5 font-display text-5xl font-semibold leading-[1.15] tracking-tight tabular-nums text-blue sm:text-6xl">
                {stopped.toLocaleString('vi-VN')}
              </p>
              <p className="mt-2.5 text-sm text-sub">
                trên tổng <strong className="font-semibold tabular-nums text-ink">{checked.toLocaleString('vi-VN')}</strong> lời gọi tool đã kiểm tra qua{' '}
                <strong className="font-semibold tabular-nums text-ink">{summary.runs.toLocaleString('vi-VN')}</strong> lượt chạy.
              </p>
            </section>

            <Section title="Phân bổ quyết định"><DecisionBar counts={summary.toolCalls} /></Section>

            <Section title="Hoạt động gần đây" aside={<Link to="/activity" className="text-sm font-medium text-blue hover:underline">Xem tất cả</Link>}>
              {events.length ? (
                <ul className="divide-y divide-line">
                  {events.map((e) => {
                    const unprotected = isUnprotectedToolCall(e);
                    return (
                      <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 text-sm first:pt-0 last:pb-0 sm:flex-nowrap">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', unprotected ? 'bg-red/60' : e.decision ? DOT[e.decision] : 'bg-ink/30')} aria-hidden="true" />
                        <span className={cn('shrink-0 text-[13px] font-medium sm:w-24', unprotected ? 'text-red' : 'text-sub')}>
                          {unprotected ? 'Shield tắt' : e.decision ? DECISION_LABEL[e.decision] : 'Thông tin'}
                        </span>
                        <span className="order-last w-full pl-5 text-ink sm:order-none sm:min-w-0 sm:flex-1 sm:truncate sm:pl-0">{describeEvent(e)}</span>
                        <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')} className="ml-auto shrink-0 text-[13px] tabular-nums text-sub sm:ml-0">{timeAgo(e.createdAt)}</time>
                        <button
                          type="button"
                          onClick={() => setReplayRunId(e.runId)}
                          className="shrink-0 rounded-md border border-line px-2 py-0.5 text-xs font-medium text-blue transition-colors hover:border-blue hover:bg-blue/5"
                        >
                          Phát lại
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="text-sm text-sub">Chưa có sự kiện nào.</p>}
            </Section>
          </div>

          <aside className="min-w-0 space-y-6">
            <Section title="Dữ liệu nhạy cảm đã che"><RankedBars rows={pii} empty="Chưa che gì." /></Section>

            <Section title="Chỉ số bổ sung">
              <dl className="divide-y divide-line">
                <Row label="Rò rỉ canary đã bắt" value={summary.canaryCaught.toLocaleString('vi-VN')} />
                <Row label="Lời gọi khi Shield tắt" value={summary.unprotectedCalls.toLocaleString('vi-VN')} note="Không kiểm tra, để so sánh" />
              </dl>
            </Section>

            {report && (
              <Section
                title="Kết quả kiểm thử Shield"
                aside={<Link to="/benchmark" className="text-xs font-semibold text-blue hover:underline">Tái hiện trực tiếp →</Link>}
              >
                <dl className="divide-y divide-line">
                  <Row label="Tấn công lọt qua" note={`${report.firewall.attacks} ca`} value={`${report.firewall.asrOff}% → ${fmtPct(report.firewall.asrOn)}`} />
                  <Row label="Lời gọi hợp lệ bị chặn nhầm" note={`${report.firewall.benign} ca`} value={fmtPct(report.firewall.falseBlockRate)} />
                  <Row label="Văn bản vô hại bị che nhầm" note={`${report.pii.negatives} mẫu`} value={`${report.pii.negativesFlagged}/${report.pii.negatives}`} />
                  {report.outputGuard && (
                    <Row
                      label="Bảo vệ đầu ra (MARKDOWN_1)"
                      note={`${report.outputGuard.attacks} tấn công · ${report.outputGuard.falsePositives} báo nhầm`}
                      value={`${report.outputGuard.blocked}/${report.outputGuard.attacks} đã chặn`}
                    />
                  )}
                  <Row label="Độ trễ che dữ liệu (1 KB)" note="p50 / p95" value={`${report.latencyMs.protectInput_1KB.p50} / ${report.latencyMs.protectInput_1KB.p95} ms`} />
                </dl>
                {report.owasp && (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="mb-2 text-xs font-semibold text-ink">Phủ chuẩn OWASP 2026 (ASR khi bật Shield)</p>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {Object.entries(report.owasp).map(([code, v]) => (
                        <div key={code} className="flex items-center justify-between rounded-md border border-line bg-cream/60 px-2 py-1 font-mono">
                          <span className="font-semibold text-ink">{code}</span>
                          <span className="text-sub">{`${v.blocked}/${v.attacks} (${fmtPct(v.asrOn)})`}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                <p className="mt-4 border-t border-line pt-3 text-[13px] leading-relaxed text-sub">{localizeEvalScope(report.scope)}</p>
                <div className="mt-3">
                  <Button size="md" variant="outline" to="/benchmark" className="w-full">
                    Mở phòng Kiểm chứng (chạy 188 ca + tự nhập)
                  </Button>
                </div>
              </Section>
            )}
          </aside>
        </div>
      )}
      {replayRunId && <TraceReplayModal runId={replayRunId} onClose={() => setReplayRunId(null)} />}
    </>
  );
}
