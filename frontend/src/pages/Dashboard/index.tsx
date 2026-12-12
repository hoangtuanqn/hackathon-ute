import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import Pagination from '@/components/ui/Pagination';
import { useAppSelector } from '@/hooks/useRedux';
import { cn } from '@/lib/utils';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';
import { DECISION_META, describeEvent } from '@/utils/events';

function Stat({ label, value, tone, accent }: { label: string; value: number; tone?: string; accent?: string }) {
  return (
    <div className={cn('rounded-xl border border-line bg-paper p-5', accent)}>
      <p className="text-sm text-sub">{label}</p>
      <p className={cn('mt-1 text-3xl font-semibold tabular-nums', tone ?? 'text-ink')}>{value.toLocaleString()}</p>
    </div>
  );
}

const fmtPct = (v: number | null) => (v === null ? '—' : `${v}%`);
const PAGE_SIZE = 10;

export default function Dashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [report, setReport] = useState<EvalReport | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const retry = useCallback(() => {
    setError('');
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([summaryRequest(), evalRequest()])
      .then(([s, r]) => {
        if (!live) return;
        setSummary(s);
        setReport(r);
      })
      .catch(() => live && setError('Could not load the dashboard.'));
    return () => { live = false; };
  }, [reloadKey]);

  useEffect(() => {
    let live = true;
    eventsRequest(page, PAGE_SIZE)
      .then((e) => {
        if (!live) return;
        setEvents(e.items);
        setTotal(e.total);
        setEventsLoading(false);
      })
      .catch(() => {
        if (!live) return;
        setError('Could not load the dashboard.');
        setEventsLoading(false);
      });
    return () => { live = false; };
  }, [page, reloadKey]);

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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-line bg-paper" />
          ))}
          <div className="h-24 animate-pulse rounded-xl border border-line bg-paper sm:col-span-2" />
        </div>
        <div className="h-56 animate-pulse rounded-xl border border-line bg-paper" />
      </div>
    );
  }

  const pii = Object.entries(summary.piiMasked);

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Welcome, ${user?.name ?? ''}`}
        subtitle="What Shield has done on your runs."
        action={<Button size="md" to="/playground">Open playground</Button>}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Runs" value={summary.runs} />
        <Stat label="Tool calls allowed" value={summary.toolCalls.allow} />
        <Stat label="Needed approval" value={summary.toolCalls.ask} tone="text-amber-700" accent={summary.toolCalls.ask > 0 ? 'border-amber-300/70' : undefined} />
        <Stat label="Blocked" value={summary.toolCalls.block} tone="text-red" accent={summary.toolCalls.block > 0 ? 'border-red/30' : undefined} />
        <Stat label="Unprotected calls (Shield off)" value={summary.unprotectedCalls} />
        <Stat label="Canary leaks caught" value={summary.canaryCaught} tone={summary.canaryCaught > 0 ? 'text-blue' : undefined} />
        <div className="rounded-xl border border-line bg-paper p-5 sm:col-span-2">
          <p className="text-sm text-sub">Sensitive data masked</p>
          {pii.length ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {pii.map(([type, count]) => (
                <span key={type} className="inline-flex items-center gap-1.5 rounded-full border border-blue/20 bg-blue/[.06] px-3 py-1 font-mono text-xs font-medium text-ink tabular-nums">
                  <span className="text-blue">{type}</span>
                  <span className="text-sub">·</span>
                  <span>{count.toLocaleString()}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-sm text-sub">None yet</p>
          )}
        </div>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink">Recent events</h2>
          <Link to="/activity" className="text-sm font-medium text-blue hover:underline">View all →</Link>
        </div>
        {eventsLoading ? (
          <div className="h-44 animate-pulse rounded-xl border border-line bg-paper" />
        ) : events.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-cream/60">
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
                  {e.decision ? (
                    <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold', DECISION_META[e.decision].cls)}>
                      {DECISION_META[e.decision].label}
                    </span>
                  ) : e.type === 'tool_call' ? (
                    <span className="shrink-0 rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold text-red">Unprotected</span>
                  ) : null}
                  <span className="text-ink [overflow-wrap:anywhere]">{describeEvent(e)}</span>
                </div>
                <span className="shrink-0 font-mono text-xs tabular-nums text-sub">{new Date(e.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-paper/60 p-6 text-center text-sm text-sub">
            No events yet. <Link to="/playground" className="font-medium text-blue underline">Run a scenario</Link> to see Shield at work.
          </p>
        )}
        <Pagination page={page} total={total} pageSize={PAGE_SIZE} onPage={(p) => { setEventsLoading(true); setPage(p); }} />
      </section>

      {report && (
        <section className="rounded-xl border border-line bg-paper p-5">
          <h2 className="text-lg font-semibold text-ink">Measured results</h2>
          <p className="mt-1 text-sm text-sub">{report.scope}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-sm text-sub">Attacks allowed (Shield off → on)</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-ink">{report.firewall.asrOff}% → {fmtPct(report.firewall.asrOn)}</dd>
              <dd className="text-xs tabular-nums text-sub">{report.firewall.attacks} attack cases</dd>
            </div>
            <div>
              <dt className="text-sm text-sub">Benign calls blocked</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-ink">{fmtPct(report.firewall.falseBlockRate)}</dd>
              <dd className="text-xs tabular-nums text-sub">{report.firewall.benign} benign cases</dd>
            </div>
            <div>
              <dt className="text-sm text-sub">Benign samples masked by mistake</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-ink">{report.pii.negativesFlagged} / {report.pii.negatives}</dd>
              <dd className="text-xs tabular-nums text-sub">{report.pii.samples} PII samples in total</dd>
            </div>
            <div>
              <dt className="text-sm text-sub">Masking latency, 1 KB prompt</dt>
              <dd className="mt-0.5 text-xl font-semibold tabular-nums text-ink">p95 {report.latencyMs.protectInput_1KB.p95} ms</dd>
              <dd className="text-xs tabular-nums text-sub">p50 {report.latencyMs.protectInput_1KB.p50} ms</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-sub">Generated {new Date(report.generatedAt).toLocaleString()}. Not a claim about real-world performance.</p>
        </section>
      )}
    </div>
  );
}
