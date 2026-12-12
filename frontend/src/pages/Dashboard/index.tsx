import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { evalRequest, eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import { useAppSelector } from '@/hooks/useRedux';
import type { DashboardEvent, EvalReport, Summary } from '@/types/dashboard';

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-paper p-5">
      <p className="text-sm text-sub">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${tone ?? 'text-ink'}`}>{value}</p>
    </div>
  );
}

const PAGE_SIZE = 10;

function describe(e: DashboardEvent): string {
  const d = e.detail ?? {};
  if (e.type === 'tool_call') return `${e.tool}: ${e.decision} (${e.ruleId})`;
  if (e.type === 'pii') return `Masked ${[...new Set(((d.found as { type: string }[]) ?? []).map((f) => f.type))].join(', ')}`;
  if (e.type === 'canary') return 'Canary token leaked and blocked';
  return `Approval for ${e.tool}: ${String(d.status)}`;
}

export default function Dashboard() {
  const user = useAppSelector((s) => s.auth.user);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [events, setEvents] = useState<DashboardEvent[]>([]);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [report, setReport] = useState<EvalReport | null>(null);

  useEffect(() => {
    Promise.all([summaryRequest(), evalRequest()])
      .then(([s, r]) => { setSummary(s); setReport(r); })
      .catch(() => setError('Could not load the dashboard.'));
  }, []);

  useEffect(() => {
    eventsRequest(page, PAGE_SIZE)
      .then((e) => { setEvents(e.items); setTotal(e.total); })
      .catch(() => setError('Could not load the dashboard.'));
  }, [page]);

  if (error) return <p role="alert" className="text-red">{error}</p>;
  if (!summary) return <p className="text-sub">Loading…</p>;
  const pii = Object.entries(summary.piiMasked);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-ink">Welcome, {user?.name}</h1>
        <Button size="md" href="/playground">Open playground</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Runs" value={summary.runs} />
        <Stat label="Tool calls allowed" value={summary.toolCalls.allow} />
        <Stat label="Needed approval" value={summary.toolCalls.ask} tone="text-amber-700" />
        <Stat label="Blocked" value={summary.toolCalls.block} tone="text-red" />
        <Stat label="Unprotected calls (Shield off)" value={summary.unprotectedCalls} />
        <Stat label="Canary leaks caught" value={summary.canaryCaught} />
        <div className="rounded-xl border border-line bg-paper p-5 sm:col-span-2">
          <p className="text-sm text-sub">Sensitive data masked</p>
          <p className="mt-2 text-sm text-ink">{pii.length ? pii.map(([t, n]) => `${t}: ${n}`).join('  ·  ') : 'None yet'}</p>
        </div>
      </div>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-ink">Recent events</h2>
        {events.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line bg-paper">
            {events.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                <span className="text-ink [overflow-wrap:anywhere]">{describe(e)}</span>
                <span className="shrink-0 text-xs text-sub">{new Date(e.createdAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-sub">
            No events yet. <Link to="/playground" className="text-blue underline">Run a scenario</Link> to see Shield at work.
          </p>
        )}
        {total > PAGE_SIZE && (
          <div className="mt-3 flex items-center justify-between text-sm text-sub">
            <Button size="md" variant="outline" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <span>Page {page} of {Math.ceil(total / PAGE_SIZE)}</span>
            <Button size="md" variant="outline" disabled={page * PAGE_SIZE >= total} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        )}
      </section>

      {report && (
        <section className="rounded-xl border border-line bg-paper p-5">
          <h2 className="text-lg font-semibold text-ink">Measured results</h2>
          <p className="mt-1 text-sm text-sub">{report.scope}</p>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div><dt className="text-sm text-sub">Attacks allowed (Shield off → on)</dt><dd className="text-xl font-semibold text-ink">{report.firewall.asrOff}% → {report.firewall.asrOn}%</dd><dd className="text-xs text-sub">{report.firewall.attacks} attack cases</dd></div>
            <div><dt className="text-sm text-sub">Benign calls blocked</dt><dd className="text-xl font-semibold text-ink">{report.firewall.falseBlockRate}%</dd><dd className="text-xs text-sub">{report.firewall.benign} benign cases</dd></div>
            <div><dt className="text-sm text-sub">Benign samples masked by mistake</dt><dd className="text-xl font-semibold text-ink">{report.pii.negativesFlagged} / {report.pii.negatives}</dd><dd className="text-xs text-sub">{report.pii.samples} PII samples in total</dd></div>
            <div><dt className="text-sm text-sub">Masking latency, 1 KB prompt</dt><dd className="text-xl font-semibold text-ink">p95 {report.latencyMs.protectInput_1KB.p95} ms</dd><dd className="text-xs text-sub">p50 {report.latencyMs.protectInput_1KB.p50} ms</dd></div>
          </dl>
          <p className="mt-3 text-xs text-sub">Generated {new Date(report.generatedAt).toLocaleString()}. Not a claim about real-world performance.</p>
        </section>
      )}
    </div>
  );
}
