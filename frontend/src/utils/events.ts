import type { DashboardEvent } from '@/types/dashboard';

export const EVENT_LABEL: Record<DashboardEvent['type'], string> = { tool_call: 'Tool call', pii: 'Data masked', canary: 'Canary leak', approval: 'Approval' };

export function describeEvent(e: DashboardEvent): string {
  const d = e.detail ?? {};
  if (e.type === 'tool_call') return `${e.tool}: ${e.decision} (${e.ruleId})`;
  if (e.type === 'pii') return `Masked ${[...new Set(((d.found as { type: string }[]) ?? []).map((f) => f.type))].join(', ')}`;
  if (e.type === 'canary') return 'Canary token leaked and blocked';
  return `Approval for ${e.tool}: ${String(d.status)}`;
}
