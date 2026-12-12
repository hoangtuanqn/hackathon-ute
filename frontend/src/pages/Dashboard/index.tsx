import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import CountUp from '@/components/ui/CountUp';
import Icon, { type IconName } from '@/components/ui/Icon';
import PageHeader from '@/components/ui/PageHeader';
import Reveal from '@/components/ui/Reveal';
import SpotlightCard from '@/components/ui/SpotlightCard';
import { useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { DECISION_META, describeEvent, isUnprotectedToolCall } from '@/utils/events';
import { localizeEvalScope } from '@/utils/localize';
import type { Decision } from '@/types/playground';
import { timeAgo } from '@/utils/time';
import DecisionDonut from './DecisionDonut';
import RankedBars from './RankedBars';

const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);
const fmtNum = (v: number) => v.toLocaleString('vi-VN');

const EVENT_STYLE: Record<Decision, { icon: IconName; cls: string }> = {
  allow: { icon: 'check', cls: 'bg-emerald-100 text-emerald-700' },
  ask: { icon: 'clock', cls: 'bg-amber-100 text-amber-700' },
  block: { icon: 'ban', cls: 'bg-red/10 text-red' },
};

function Section({ title, aside, delay, children }: { title: string; aside?: React.ReactNode; delay?: number; children: React.ReactNode }) {
  return (
    <Reveal as="section" delay={delay} className="rounded-2xl border border-line bg-paper p-5 shadow-[0_8px_30px_-12px_rgba(15,23,42,.12)] sm:p-6">
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {aside}
      </div>
      {children}
    </Reveal>
  );
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3 text-sm first:pt-0 last:pb-0">
      <dt className="text-ink">{label}{note && <span className="mt-0.5 block text-[13px] leading-snug text-sub">{note}</span>}</dt>
      <dd className="shrink-0 text-right font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function StatTile({ icon, tone, label, value, note, delay }: { icon: IconName; tone: string; label: string; value: number; note: string; delay: number }) {
  return (
    <SpotlightCard delay={delay} className="rounded-2xl bg-paper p-5 hover:-translate-y-1 hover:shadow-xl hover:shadow-blue/10">
      <span className={cn('grid h-10 w-10 place-items-center rounded-xl', tone)}><Icon name={icon} /></span>
      <p className="mt-4 font-display text-3xl font-semibold tracking-tight tabular-nums text-ink"><CountUp end={value} /></p>
      <p className="mt-1 text-sm font-medium text-ink">{label}</p>
      <p className="mt-0.5 text-[13px] leading-snug text-sub">{note}</p>
    </SpotlightCard>
  );
}

function Hero({ name, stopped, checked, report }: { name: string; stopped: number; checked: number; report: EvalReport | null }) {
  return (
    <Reveal as="section" className="relative overflow-hidden rounded-3xl bg-ink2 p-6 text-white shadow-2xl shadow-blue/20 sm:p-9">
      <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/.05)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/.05)_1px,transparent_1px)] bg-[size:40px_40px]" />
      <div aria-hidden="true" className="absolute -top-32 -right-20 h-96 w-96 rounded-full bg-blue/60 blur-3xl" />
      <div aria-hidden="true" className="absolute -bottom-40 left-1/4 h-80 w-80 rounded-full bg-sky/20 blur-3xl" />

      <div className="relative flex flex-wrap items-end justify-between gap-8">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
            <Icon name="risk" className="h-4 w-4 text-sky" />BitHawk Shield
          </p>
          <h1 className="mt-4 font-display text-2xl font-semibold tracking-[-0.01em] sm:text-3xl">{name ? `Xin chào, ${name}` : 'Tổng quan'}</h1>
          <p className="mt-6 bg-gradient-to-br from-white to-sky bg-clip-text font-display text-7xl font-semibold leading-none tracking-tight tabular-nums text-transparent sm:text-8xl">
            <CountUp end={stopped} />
          </p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-white/70">
            hành động đã bị chặn hoặc giữ lại chờ duyệt, trên <strong className="font-semibold text-white">{fmtNum(checked)}</strong> lời gọi tool được kiểm tra.
          </p>
          <div className="mt-6"><Button size="md" variant="light" to="/playground">Mở Thử nghiệm<Icon name="playground" className="h-4 w-4" /></Button></div>
        </div>

        {report && (
          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur">
            <p className="text-sm font-medium text-white/80">Tỉ lệ tấn công lọt qua</p>
            <div className="mt-3 flex items-end gap-4 tabular-nums">
              <div>
                <p className="text-3xl font-semibold text-coral">{report.firewall.asrOff}%</p>
                <p className="mt-1 text-xs text-white/60">Shield tắt</p>
              </div>
              <span aria-hidden="true" className="pb-6 text-xl text-white/40">→</span>
              <div>
                <p className="text-5xl font-semibold text-emerald-300">{fmtPct(report.firewall.asrOn)}</p>
                <p className="mt-1 text-xs text-white/60">Shield bật</p>
              </div>
            </div>
            <p className="mt-3 border-t border-white/10 pt-3 text-xs text-white/60">Kiểm thử trên {report.firewall.attacks} ca tấn công</p>
          </div>
        )}
      </div>
    </Reveal>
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
        <div className="h-72 animate-pulse rounded-3xl bg-ink/10" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-40 animate-pulse rounded-2xl border border-line bg-paper" />)}
        </div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="space-y-6">
            <div className="h-56 animate-pulse rounded-2xl border border-line bg-paper" />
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
  const pii = Object.entries(summary.piiMasked);
  const piiTotal = pii.reduce((n, [, v]) => n + v, 0);
  const first = user?.name?.trim().split(/\s+/).slice(-1)[0] ?? '';

  if (!checked && !pii.length && !summary.runs) {
    return (
      <>
        <PageHeader title={first ? `Xin chào, ${first}` : 'Tổng quan'} subtitle="Toàn bộ hoạt động bảo vệ trên tài khoản của bạn từ lúc bắt đầu." />
        <GettingStarted />
      </>
    );
  }

  return (
    <div className="space-y-6">
      <Hero name={first} stopped={ask + block} checked={checked} report={report} />

      <section aria-label="Số liệu chính" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile delay={0} icon="playground" tone="bg-blue/10 text-blue" label="Lượt chạy" value={summary.runs} note="Từ lúc bắt đầu" />
        <StatTile delay={1} icon="activity" tone="bg-emerald-100 text-emerald-700" label="Lời gọi đã kiểm tra" value={checked} note={`${fmtNum(summary.unprotectedCalls)} lời gọi khi Shield tắt (không kiểm tra)`} />
        <StatTile delay={2} icon="lock" tone="bg-violet-100 text-violet-700" label="Dữ liệu đã che" value={piiTotal} note="Thông tin nhạy cảm" />
        <StatTile delay={3} icon="risk" tone="bg-red/10 text-red" label="Rò rỉ canary đã bắt" value={summary.canaryCaught} note="Phản hồi bị chặn" />
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <Section title="Phân bổ quyết định"><DecisionDonut counts={summary.toolCalls} /></Section>

          <Section title="Hoạt động gần đây" delay={1} aside={<Link to="/activity" className="text-sm font-medium text-blue hover:underline">Xem tất cả →</Link>}>
            {events.length ? (
              <ul className="-mx-2">
                {events.map((e) => {
                  const unprotected = isUnprotectedToolCall(e);
                  const style = unprotected ? { icon: 'info' as const, cls: 'bg-red/10 text-red' } : e.decision ? EVENT_STYLE[e.decision] : { icon: 'info' as const, cls: 'bg-ink/5 text-sub' };
                  return (
                    <li key={e.id} className="flex items-center gap-3 rounded-xl px-2 py-2.5 text-sm transition-colors hover:bg-cream">
                      <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', style.cls)}><Icon name={style.icon} className="h-4 w-4" /></span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink">{describeEvent(e)}</p>
                        <p className={cn('text-[13px]', unprotected ? 'text-red' : 'text-sub')}>{unprotected ? 'Shield tắt' : e.decision ? DECISION_META[e.decision].label : 'Thông tin'}</p>
                      </div>
                      <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString('vi-VN')} className="shrink-0 text-[13px] tabular-nums text-sub">{timeAgo(e.createdAt)}</time>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-sub">Chưa có sự kiện nào.</p>}
          </Section>
        </div>

        <aside className="min-w-0 space-y-6">
          <Section title="Dữ liệu nhạy cảm đã che" delay={1}><RankedBars rows={pii} empty="Chưa che gì." /></Section>

          {report && (
            <Section title="Chất lượng Shield" delay={2}>
              <dl className="divide-y divide-line">
                <Row label="Lời gọi hợp lệ bị chặn nhầm" note={`${report.firewall.benign} ca`} value={fmtPct(report.firewall.falseBlockRate)} />
                <Row label="Văn bản vô hại bị che nhầm" note={`${report.pii.negatives} mẫu`} value={`${report.pii.negativesFlagged}/${report.pii.negatives}`} />
                <Row label="Độ trễ che dữ liệu (1 KB)" note="p50 / p95" value={`${report.latencyMs.protectInput_1KB.p50} / ${report.latencyMs.protectInput_1KB.p95} ms`} />
              </dl>
              <p className="mt-4 border-t border-line pt-3 text-[13px] leading-relaxed text-sub">{localizeEvalScope(report.scope)}</p>
            </Section>
          )}
        </aside>
      </div>
    </div>
  );
}
