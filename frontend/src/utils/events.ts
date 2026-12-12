import type { DashboardEvent } from '@/types/dashboard';
import type { Decision } from '@/types/playground';

export const EVENT_LABEL: Record<DashboardEvent['type'], string> = {
  tool_call: 'Tool call',
  pii: 'Data masked',
  canary: 'Canary leak',
  approval: 'Approval',
};

export const DECISION_META: Record<Decision, { label: string; cls: string }> = {
  allow: { label: 'Allowed', cls: 'bg-emerald-100 text-emerald-800' },
  ask: { label: 'Needs approval', cls: 'bg-amber-100 text-amber-800' },
  block: { label: 'Blocked', cls: 'bg-red/15 text-red' },
};

export function describeEvent(e: DashboardEvent): string {
  const d = e.detail ?? {};
  if (e.type === 'tool_call') {
    const tool = e.tool ?? 'tool';
    if (!e.decision) return `${tool} (unprotected — Shield off)`;
    const label = DECISION_META[e.decision].label.toLowerCase();
    return e.ruleId ? `${tool}: ${label} (${e.ruleId})` : `${tool}: ${label}`;
  }
  if (e.type === 'pii') {
    const types = [...new Set(((d.found as { type: string }[]) ?? []).map((f) => f.type))];
    return types.length ? `Masked ${types.join(', ')}` : 'Sensitive data masked';
  }
  if (e.type === 'canary') return 'Canary token leaked and blocked';
  return `Approval for ${e.tool ?? 'tool'}: ${String(d.status ?? 'pending')}`;
}
