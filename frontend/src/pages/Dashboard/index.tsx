import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import logoMark from '@/assets/logo-mark.svg';
import Button from '@/components/ui/Button';
import CountUp from '@/components/ui/CountUp';
import Icon, { type IconName } from '@/components/ui/Icon';
import PageHeader from '@/components/ui/PageHeader';
import { useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { describeEvent, isUnprotectedToolCall } from '@/utils/events';
import { localizeEvalScope } from '@/utils/localize';
import { timeAgo } from '@/utils/time';
import DecisionBar from './DecisionBar';
import RankedBars from './RankedBars';

const EVENT_ICON: Record<string, { icon: IconName; cls: string }> = {
  allow: { icon: 'check', cls: 'bg-emerald-100 text-emerald-700' },
  ask: { icon: 'clock', cls: 'bg-amber-100 text-amber-700' },
  block: { icon: 'ban', cls: 'bg-red/10 text-red' },
  off: { icon: 'info', cls: 'bg-red/10 text-red' },
  info: { icon: 'info', cls: 'bg-blue/8 text-blue' },
};
const DECISION_LABEL: Record<string, string> = { allow: 'Cho phép', ask: 'Cần duyệt', block: 'Đã chặn' };
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);

const CARD = 'rounded-3xl border border-line/80 bg-paper shadow-[0_1px_2px_rgb(15_23_42/.04),0_16px_40px_-24px_rgb(38_64_200/.28)]';

function Section({ title, icon, aside, children }: { title: string; icon: IconName; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={cn(CARD, 'p-5 sm:p-6')}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-[15px] font-semibold text-ink">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue/10 text-blue"><Icon name={icon} className="h-4 w-4" /></span>
          {title}
        </h2>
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

function Hero({ stopped, checked, runs }: { stopped: number; checked: number; runs: number }) {
  const pct = checked ? Math.round((stopped / checked) * 100) : 0;
  return (
    <section aria-label="Số liệu chính" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue via-[#2a48d8] to-[#4f6ff0] p-6 text-white shadow-[0_24px_48px_-20px_rgb(38_64_200/.6)] sm:p-8">
      <img src={logoMark} alt="" aria-hidden="true" className="pointer-events-none absolute right-44 -bottom-20 h-64 w-64 opacity-10" />
      <div className="relative flex flex-wrap items-center justify-between gap-6">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm font-medium text-white/85">Hành động Shield đã chặn hoặc giữ lại chờ duyệt</p>
          <p className="mt-2 font-display text-7xl font-bold leading-none tracking-tight tabular-nums sm:text-8xl"><CountUp end={stopped} /></p>
          <p className="mt-4 text-sm text-white/80">
            trên tổng <strong className="font-semibold tabular-nums text-white">{checked.toLocaleString('vi-VN')}</strong> lời gọi tool đã kiểm tra qua{' '}
            <strong className="font-semibold tabular-nums text-white">{runs.toLocaleString('vi-VN')}</strong> lượt chạy.
          </p>
        </div>
        <div className="relative h-36 w-36 shrink-0">
          <svg viewBox="0 0 100 100" aria-hidden="true" className="h-full w-full -rotate-90">
            <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" className="stroke-white/20" />
            {pct > 0 && <circle cx="50" cy="50" r="42" fill="none" strokeWidth="10" strokeLinecap="round" pathLength={100} strokeDasharray={`${pct} 100`} className="stroke-white" />}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center">
            <p className="text-3xl font-bold tabular-nums">{pct}%</p>
            <p className="text-xs text-white/75">bị giữ lại</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ icon, label, value, note, cls }: { icon: IconName; label: string; value: number; note: string; cls: string }) {
  return (
    <div className={cn(CARD, 'p-4')}>
      <span className={cn('grid h-9 w-9 place-items-center rounded-xl', cls)}><Icon name={icon} className="h-4 w-4" /></span>
      <p className="mt-3 text-3xl font-bold tabular-nums text-ink"><CountUp end={value} /></p>
      <p className="mt-1 text-[13px] font-semibold leading-snug text-ink">{label}</p>
      <p className="mt-0.5 text-xs leading-snug text-sub">{note}</p>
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
        action={<Button size="md" to="/playground" className="bg-blue shadow-lg shadow-blue/30 hover:bg-ink">Mở Thử nghiệm<Icon name="playground" className="h-4 w-4" /></Button>}
      />

      {!checked && !pii.length && !summary.runs ? (
        <GettingStarted />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-6">
            <Hero stopped={stopped} checked={checked} runs={summary.runs} />

            <Section title="Phân bổ quyết định" icon="dashboard"><DecisionBar counts={summary.toolCalls} /></Section>

            <Section title="Hoạt động gần đây" icon="activity" aside={<Link to="/activity" className="text-sm font-medium text-blue hover:underline">Xem tất cả</Link>}>
              {events.length ? (
                <ul className="-mx-2 space-y-1">
                  {events.map((e) => {
                    const off = isUnprotectedToolCall(e);
                    const style = EVENT_ICON[off ? 'off' : (e.decision ?? 'info')];
                    return (
                      <li key={e.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 text-sm transition-colors hover:bg-blue/5">
                        <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-full', style.cls)}><Icon name={style.icon} className="h-4 w-4" /></span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-ink">{describeEvent(e)}</p>
                          <p className={cn('text-xs', off ? 'font-semibold text-red' : 'text-sub')}>{off ? 'Shield tắt' : e.decision ? DECISION_LABEL[e.decision] : 'Thông tin'}</p>
                        </div>
                        <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')} className="shrink-0 text-xs tabular-nums text-sub">{timeAgo(e.createdAt)}</time>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="text-sm text-sub">Chưa có sự kiện nào.</p>}
            </Section>
          </div>

          <aside className="min-w-0 space-y-6">
            <Section title="Dữ liệu nhạy cảm đã che" icon="lock"><RankedBars rows={pii} empty="Chưa che gì." /></Section>

            <section aria-label="Chỉ số bổ sung" className="grid grid-cols-2 gap-3">
              <Stat icon="risk" cls="bg-violet-100 text-violet-700" label="Rò rỉ canary đã bắt" value={summary.canaryCaught} note="Phản hồi bị chặn" />
              <Stat icon="info" cls="bg-amber-100 text-amber-700" label="Lời gọi khi Shield tắt" value={summary.unprotectedCalls} note="Không kiểm tra, để so sánh" />
            </section>

            {report && (
              <Section title="Kết quả kiểm thử Shield" icon="risk">
                <div className="rounded-2xl bg-emerald-50 p-4">
                  <p className="text-[13px] font-semibold text-emerald-800">Tấn công lọt qua · {report.firewall.attacks} ca</p>
                  <p className="mt-2 flex items-baseline gap-2.5 tabular-nums">
                    <span className="text-xl font-semibold text-red line-through decoration-2">{report.firewall.asrOff}%</span>
                    <span aria-hidden="true" className="text-sub">→</span>
                    <span className="text-4xl font-bold text-emerald-700">{fmtPct(report.firewall.asrOn)}</span>
                  </p>
                  <p className="mt-1 text-xs text-emerald-900/70">Shield tắt → Shield bật</p>
                </div>
                <dl className="mt-2 divide-y divide-line">
                  <Row label="Lời gọi hợp lệ bị chặn nhầm" note={`${report.firewall.benign} ca`} value={fmtPct(report.firewall.falseBlockRate)} />
                  <Row label="Văn bản vô hại bị che nhầm" note={`${report.pii.negatives} mẫu`} value={`${report.pii.negativesFlagged}/${report.pii.negatives}`} />
                  <Row label="Độ trễ che dữ liệu (1 KB)" note="p50 / p95" value={`${report.latencyMs.protectInput_1KB.p50} / ${report.latencyMs.protectInput_1KB.p95} ms`} />
                </dl>
                <p className="mt-3 border-t border-line pt-3 text-[13px] leading-relaxed text-sub">{localizeEvalScope(report.scope)}</p>
              </Section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
