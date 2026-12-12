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
const DECISION_LABEL: Record<string, string> = { allow: 'Allowed', ask: 'Held', block: 'Blocked' };
const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between border-b border-line pb-2">
        <h2 className="text-xs font-semibold uppercase tracking-[.14em] text-sub">{title}</h2>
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
    ['Run an attack with Shield off', 'Open the playground, pick “Malicious email” and see the agent leak data.'],
    ['Run it again with Shield on', 'Same email, same agent. Watch the action get held or blocked, with the reason.'],
    ['Get approvals in Telegram', 'Connect a chat in Settings to approve or reject from your phone (Team plan).'],
  ];
  return (
    <div className="border-y border-line py-8">
      <h2 className="text-lg font-semibold text-ink">Nothing has been checked yet</h2>
      <ol className="mt-5 space-y-5">
        {steps.map(([t, d], i) => (
          <li key={t} className="flex gap-4">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line text-sm font-semibold tabular-nums text-ink">{i + 1}</span>
            <div><p className="font-medium text-ink">{t}</p><p className="text-sm text-sub">{d}</p></div>
          </li>
        ))}
      </ol>
      <div className="mt-6"><Button size="md" to="/playground">Open the playground</Button></div>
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
      .catch(() => live && setError('Could not load the dashboard.'));
    return () => { live = false; };
  }, [reloadKey]);

  if (error) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/30 bg-red/5 p-5 text-sm text-red">
        <span>{error}</span>
        <Button size="md" variant="outline" onClick={retry}>Retry</Button>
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
      <PageHeader title={`Hello, ${first}`} subtitle="All activity on your account, since you started." action={<Button size="md" to="/playground">Open playground</Button>} />

      {!checked && !pii.length && !summary.runs ? (
        <GettingStarted />
      ) : (
        <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="space-y-10">
            <section aria-label="Headline">
              <p className="text-sm text-sub">Actions Shield stopped or held for approval</p>
              <p className="mt-1 text-6xl font-semibold leading-none tracking-tight tabular-nums text-ink">{stopped.toLocaleString()}</p>
              <p className="mt-3 text-sm text-sub">out of {checked.toLocaleString()} tool calls checked across {summary.runs.toLocaleString()} {summary.runs === 1 ? 'run' : 'runs'}.</p>
            </section>

            <Section title="Decisions"><DecisionBar counts={summary.toolCalls} /></Section>

            <Section title="Recent activity" aside={<Link to="/activity" className="text-sm font-medium text-blue hover:underline">View all</Link>}>
              {events.length ? (
                <ul className="divide-y divide-line">
                  {events.map((e) => {
                    const unprotected = !e.decision && e.type === 'tool_call';
                    return (
                      <li key={e.id} className="flex items-center gap-3 py-2.5 text-sm">
                        <span className={cn('h-2 w-2 shrink-0 rounded-full', e.decision ? DOT[e.decision] : unprotected ? 'bg-red/60' : 'bg-ink/30')} aria-hidden="true" />
                        <span className={cn('w-16 shrink-0 text-xs font-medium', unprotected ? 'text-red' : 'text-sub')}>
                          {e.decision ? DECISION_LABEL[e.decision] : unprotected ? 'Shield off' : 'Info'}
                        </span>
                        <span className="min-w-0 flex-1 truncate text-ink">{describeEvent(e)}</span>
                        <time dateTime={e.createdAt} title={new Date(e.createdAt).toLocaleString()} className="shrink-0 text-xs tabular-nums text-sub">{timeAgo(e.createdAt)}</time>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="text-sm text-sub">No events yet.</p>}
            </Section>
          </div>

          <aside className="space-y-10">
            <Section title="Sensitive data masked"><RankedBars rows={pii} empty="Nothing masked yet." /></Section>

            <Section title="Also">
              <dl className="divide-y divide-line">
                <Row label="Canary leaks caught" value={summary.canaryCaught} />
                <Row label="Calls with Shield off" value={summary.unprotectedCalls} note="Not checked, for comparison" />
              </dl>
            </Section>

            {report && (
              <Section title="Measured results">
                <dl className="divide-y divide-line">
                  <Row label="Attacks that got through" note={`${report.firewall.attacks} cases`} value={`${report.firewall.asrOff}% → ${fmtPct(report.firewall.asrOn)}`} />
                  <Row label="Normal calls blocked" note={`${report.firewall.benign} cases`} value={fmtPct(report.firewall.falseBlockRate)} />
                  <Row label="Harmless text masked" note={`${report.pii.negatives} samples`} value={`${report.pii.negativesFlagged} of ${report.pii.negatives}`} />
                  <Row label="Masking time, 1 KB" note="p50 / p95" value={`${report.latencyMs.protectInput_1KB.p50} / ${report.latencyMs.protectInput_1KB.p95} ms`} />
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-sub">{report.scope}</p>
              </Section>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
