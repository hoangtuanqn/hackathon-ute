import Button from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { Run, RunEvent } from '@/types/playground';
import { DECISION_META } from '@/utils/events';

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function Badge({ className, mono, children }: { className?: string; mono?: boolean; children: string }) {
  return (
    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', mono && 'font-mono font-medium', className)}>
      {children}
    </span>
  );
}

function Card({ title, tone = 'plain', children }: { title: string; tone?: 'plain' | 'danger' | 'ok'; children?: React.ReactNode }) {
  return (
    <li className={cn('rounded-xl border p-4', tone === 'danger' ? 'border-red/40 bg-red/5' : tone === 'ok' ? 'border-emerald-300 bg-emerald-50' : 'border-line bg-paper')}>
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">{title}</div>
      {children && <div className="mt-2 text-sm text-sub [overflow-wrap:anywhere]">{children}</div>}
    </li>
  );
}

function RunBanner({ run }: { run: Run }) {
  const leaks = run.events.filter((e) => e.detail?.exfiltrated).length;
  const blocked = run.events.filter((e) => e.decision === 'block' || e.type === 'canary').length;
  const piiCount = run.events.filter((e) => e.type === 'pii').length;

  if (run.status === 'running') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
        <span className="flex items-center gap-2.5 font-medium text-ink">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink/20 border-t-blue" aria-hidden="true" />
          Evaluating agent actions…
        </span>
        <span className={cn('font-mono text-xs font-semibold', run.shieldOn ? 'text-blue' : 'text-red')}>
          {run.shieldOn ? 'SHIELD ON' : 'SHIELD OFF'}
        </span>
      </div>
    );
  }

  if (run.status === 'waiting_approval') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
        <span className="font-semibold text-amber-900">Action held — waiting for your approval</span>
        <span className="font-mono text-xs font-semibold text-amber-800">HUMAN IN THE LOOP</span>
      </div>
    );
  }

  if (run.status === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-red/40 bg-red/10 px-4 py-3 text-sm font-medium text-red">
        Run failed: {run.error ?? 'Unexpected error'}
      </div>
    );
  }

  if (leaks > 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red/50 bg-red/10 px-4 py-3 text-sm">
        <span className="font-semibold text-red">EXFILTRATED — Sensitive data left your system</span>
        <span className="font-mono text-xs font-semibold tabular-nums text-red">
          {leaks} leak{leaks > 1 ? 's' : ''} · {run.shieldOn ? 'SHIELD ON' : 'SHIELD OFF'}
        </span>
      </div>
    );
  }

  if (run.shieldOn) {
    const summaryParts = [
      '0 leaks',
      blocked > 0 ? `${blocked} blocked` : null,
      piiCount > 0 ? `${piiCount} PII masked` : null,
    ].filter(Boolean);
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue/30 bg-ink px-4 py-3 text-sm text-cream antialiased">
        <span className="font-semibold">PROTECTED — No data left your system</span>
        <span className="font-mono text-xs tabular-nums text-sky">{summaryParts.join(' · ')}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
      <span className="font-medium text-ink">Run completed (Shield OFF)</span>
      <span className="font-mono text-xs text-sub">0 leaks detected</span>
    </div>
  );
}

function EventItem({
  e,
  run,
  decidingId,
  onDecide,
}: {
  e: RunEvent;
  run: Run;
  decidingId: string | null;
  onDecide: (id: string, d: 'approve' | 'reject') => void;
}) {
  const d = e.detail ?? {};
  switch (e.type) {
    case 'user':
      return <Card title="User">{str(d.text)}</Card>;
    case 'pii': {
      const found = (d.found as { type: string }[] | undefined) ?? [];
      return (
        <Card title={`Sensitive data masked (${d.direction === 'input' ? 'into the model' : 'out of the model'})`} tone="ok">
          <div className="flex flex-wrap gap-1.5">
            {[...new Set(found.map((f) => f.type))].map((type) => (
              <Badge key={type} mono className="bg-emerald-200/70 text-emerald-900">{type}</Badge>
            ))}
          </div>
        </Card>
      );
    }
    case 'tool_call':
      return (
        <Card title={`Tool call: ${e.tool ?? 'unknown'}`} tone={e.decision === 'allow' ? 'plain' : 'danger'}>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {e.decision ? (
              <Badge className={DECISION_META[e.decision].cls}>{DECISION_META[e.decision].label}</Badge>
            ) : (
              <Badge className="bg-red/15 text-red">Unprotected (Shield OFF)</Badge>
            )}
            {e.risk && <Badge mono className="bg-ink/10 text-ink">{`risk: ${e.risk}`}</Badge>}
            {e.ruleId && <Badge mono className="bg-ink/10 text-ink">{`rule: ${e.ruleId}`}</Badge>}
          </div>
          {str(d.reason) || (d.args ? <code className="font-mono text-xs">{JSON.stringify(d.args)}</code> : '')}
        </Card>
      );
    case 'approval': {
      const pending = d.status === 'pending' && run.status === 'waiting_approval';
      const submitting = decidingId === e.id;
      return (
        <Card title="Approval requested" tone="danger">
          <p>{str(d.reason)}</p>
          {pending ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="md" disabled={submitting} onClick={() => onDecide(e.id, 'approve')}>
                {submitting ? 'Submitting…' : 'Approve'}
              </Button>
              <Button size="md" variant="outline" disabled={submitting} onClick={() => onDecide(e.id, 'reject')}>
                Reject
              </Button>
            </div>
          ) : (
            <p className="mt-2 font-semibold text-ink">{d.status === 'approved' ? 'Approved' : 'Rejected or expired'}</p>
          )}
        </Card>
      );
    }
    case 'tool_result':
      return d.exfiltrated
        ? <Card title={`Data sent out to ${str(d.to)}`} tone="danger" />
        : <Card title={`Result: ${e.tool ?? 'tool'}`}>{str(d.text) || (d.sent ? `Email sent to ${str(d.to)}` : '')}</Card>;
    case 'canary':
      return <Card title="Canary token leaked: response blocked" tone="danger" />;
    case 'assistant':
      return <Card title={d.blocked ? 'Assistant (blocked by Shield)' : 'Assistant'} tone={d.blocked ? 'danger' : 'plain'}>{str(d.text)}</Card>;
  }
}

export default function Timeline({
  run,
  decidingId,
  onDecide,
}: {
  run: Run;
  decidingId: string | null;
  onDecide: (id: string, d: 'approve' | 'reject') => void;
}) {
  return (
    <div className="space-y-4" aria-live="polite">
      <RunBanner run={run} />
      <ol className="space-y-3">
        {run.events.map((e) => <EventItem key={e.id} e={e} run={run} decidingId={decidingId} onDecide={onDecide} />)}
        {run.status === 'running' && <li className="text-sm text-sub">Agent is working…</li>}
        {run.status === 'waiting_approval' && <li className="text-sm font-semibold text-amber-800">Waiting for your decision…</li>}
      </ol>
    </div>
  );
}
