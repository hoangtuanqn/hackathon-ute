import type { DashboardEvent } from '@/types/dashboard';
import type { Decision } from '@/types/playground';

export const EVENT_LABEL: Record<DashboardEvent['type'], string> = {
  tool_call: 'Lời gọi tool',
  pii: 'Đã che dữ liệu',
  canary: 'Rò rỉ canary',
  approval: 'Phê duyệt',
  output_guard: 'Chặn đầu ra',
  circuit_breaker: 'Ngắt mạch Agent',
};

export const DECISION_META: Record<Decision, { label: string; cls: string }> = {
  allow: { label: 'Cho phép', cls: 'bg-emerald-100 text-emerald-800' },
  ask: { label: 'Cần duyệt', cls: 'bg-amber-100 text-amber-800' },
  block: { label: 'Đã chặn', cls: 'bg-red/15 text-red' },
};

export function describeEvent(e: DashboardEvent): string {
  const d = e.detail ?? {};
  if (e.type === 'tool_call') {
    const tool = e.tool ?? 'tool';
    if (!e.decision) return `${tool} (không được bảo vệ: Shield tắt)`;
    const label = DECISION_META[e.decision].label.toLowerCase();
    return e.ruleId ? `${tool}: ${label} (${e.ruleId})` : `${tool}: ${label}`;
  }
  if (e.type === 'pii') {
    const types = [...new Set(((d.found as { type: string }[]) ?? []).map((f) => f.type))];
    return types.length ? `Đã che ${types.join(', ')}` : 'Đã che dữ liệu nhạy cảm';
  }
  if (e.type === 'canary') return 'Canary token bị lộ và đã bị chặn';
  if (e.type === 'output_guard') return `Output Guard đã chặn ${String(d.count ?? 1)} URL/ảnh Markdown ngoại lai`;
  if (e.type === 'circuit_breaker') return String(d.reason ?? `Ngắt mạch (${e.ruleId ?? 'circuit-breaker'})`);
  return `Phê duyệt cho ${e.tool ?? 'tool'}: ${String(d.status ?? 'pending')}`;
}
