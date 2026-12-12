import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { eventsRequest, summaryRequest } from '@/api-requests/dashboard.requests';
import Button from '@/components/ui/Button';
import { useAppSelector } from '@/hooks/useRedux';
import type { DashboardEvent, Summary } from '@/types/dashboard';

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-line bg-paper p-5">
      <p className="text-sm text-sub">{label}</p>
      <p className={`mt-1 text-3xl font-semibold ${tone ?? 'text-ink'}`}>{value}</p>
    </div>
  );
}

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

  useEffect(() => {
    Promise.all([summaryRequest(), eventsRequest(1)])
      .then(([s, e]) => { setSummary(s); setEvents(e.items); })
      .catch(() => setError('Could not load the dashboard.'));
  }, []);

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
      </section>
    </div>
  );
}
