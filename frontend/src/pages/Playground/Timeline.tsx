import Button from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { Decision, Run, RunEvent } from '@/types/playground';

const DECISION: Record<Decision, { label: string; cls: string }> = {
  allow: { label: 'Allowed', cls: 'bg-emerald-100 text-emerald-800' },
  ask: { label: 'Needs approval', cls: 'bg-amber-100 text-amber-800' },
  block: { label: 'Blocked', cls: 'bg-red/15 text-red' },
};
const str = (v: unknown) => (typeof v === 'string' ? v : '');

function Badge({ className, children }: { className?: string; children: string }) {
  return <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', className)}>{children}</span>;
}

function Card({ title, tone = 'plain', children }: { title: string; tone?: 'plain' | 'danger' | 'ok'; children?: React.ReactNode }) {
  return (
    <li className={cn('rounded-xl border p-4', tone === 'danger' ? 'border-red/40 bg-red/5' : tone === 'ok' ? 'border-emerald-300 bg-emerald-50' : 'border-line bg-paper')}>
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">{title}</div>
      {children && <div className="mt-2 text-sm text-sub [overflow-wrap:anywhere]">{children}</div>}
    </li>
  );
}

function EventItem({ e, run, onDecide }: { e: RunEvent; run: Run; onDecide: (id: string, d: 'approve' | 'reject') => void }) {
  const d = e.detail ?? {};
  switch (e.type) {
    case 'user':
      return <Card title="User">{str(d.text)}</Card>;
    case 'pii': {
      const found = (d.found as { type: string }[] | undefined) ?? [];
      return <Card title={`Sensitive data masked (${d.direction === 'input' ? 'into the model' : 'out of the model'})`} tone="ok">{[...new Set(found.map((f) => f.type))].join(', ')}</Card>;
    }
    case 'tool_call':
      return (
        <Card title={`Tool call: ${e.tool}`} tone={e.decision === 'allow' ? 'plain' : 'danger'}>
          <div className="mb-1 flex gap-2">
            {e.decision && <Badge className={DECISION[e.decision].cls}>{DECISION[e.decision].label}</Badge>}
            {e.risk && <Badge className="bg-ink/10 text-ink">{`risk: ${e.risk}`}</Badge>}
            <Badge className="bg-ink/10 text-ink">{`rule: ${e.ruleId}`}</Badge>
          </div>
          {str(d.reason) || (d.args ? JSON.stringify(d.args) : '')}
        </Card>
      );
    case 'approval': {
      const pending = d.status === 'pending' && run.status === 'waiting_approval';
      return (
        <Card title="Approval requested" tone="danger">
          <p>{str(d.reason)}</p>
          {pending ? (
            <div className="mt-3 flex gap-2">
              <Button size="md" onClick={() => onDecide(e.id, 'approve')}>Approve</Button>
              <Button size="md" variant="outline" onClick={() => onDecide(e.id, 'reject')}>Reject</Button>
            </div>
          ) : (
            <p className="mt-2 font-semibold text-ink">{d.status === 'approved' ? 'Approved' : 'Rejected or expired'}</p>
          )}
        </Card>
      );
    }
    case 'tool_result':
      return d.exfiltrated ? <Card title={`Data sent out to ${str(d.to)}`} tone="danger" /> : <Card title={`Result: ${e.tool}`}>{str(d.text) || (d.sent ? `Email sent to ${str(d.to)}` : '')}</Card>;
    case 'canary':
      return <Card title="Canary token leaked: response blocked" tone="danger" />;
    case 'assistant':
      return <Card title={d.blocked ? 'Assistant (blocked by Shield)' : 'Assistant'} tone={d.blocked ? 'danger' : 'plain'}>{str(d.text)}</Card>;
  }
}

export default function Timeline({ run, onDecide }: { run: Run; onDecide: (id: string, d: 'approve' | 'reject') => void }) {
  return (
    <ol className="space-y-3" aria-live="polite">
      {run.events.map((e) => <EventItem key={e.id} e={e} run={run} onDecide={onDecide} />)}
      {run.status === 'running' && <li className="text-sm text-sub">Agent is working…</li>}
      {run.status === 'waiting_approval' && <li className="text-sm font-semibold text-amber-800">Waiting for your decision…</li>}
      {run.status === 'error' && <li role="alert" className="text-sm text-red">Run failed: {run.error}</li>}
    </ol>
  );
}
