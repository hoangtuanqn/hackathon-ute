import type { DashboardEvent } from '@/types/dashboard';
import type { Decision } from '@/types/playground';

export const EVENT_LABEL: Record<DashboardEvent['type'], string> = {
  intent: 'Khóa mục tiêu (ASI01)',
  warning: 'Cảnh báo injection',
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
  block: { label: 'Đã chặn', cls: 'bg-[#17236b] text-white' },
};

export function approvalDecisionMeta(detail: Record<string, unknown> | null): { label: string; cls: string } {
  const status = String(detail?.status ?? 'pending');
  if (status === 'approved') return { label: 'Đã duyệt', cls: 'bg-emerald-100 text-emerald-800' };
  if (status === 'rejected') return { label: 'Đã từ chối', cls: 'bg-red/15 text-red' };
  if (status === 'expired') return { label: 'Hết hạn', cls: 'bg-ink/10 text-sub' };
  return DECISION_META.ask;
}

export const RISK_VI = { low: 'thấp', medium: 'trung bình', high: 'cao' } as const;

export const APPROVAL_STATUS_VI: Record<string, string> = {
  pending: 'đang chờ duyệt',
  approved: 'đã duyệt',
  rejected: 'đã từ chối',
  expired: 'hết hạn',
};

export interface ParamOrigin {
  path: string;
  origin: 'user' | 'unknown' | 'untrusted';
  source?: string;
}

export const ORIGIN_META: Record<ParamOrigin['origin'], { label: string; cls: string }> = {
  user: { label: 'tin cậy (người dùng)', cls: 'border-emerald-200 bg-emerald-50 text-emerald-900' },
  unknown: { label: 'không rõ nguồn', cls: 'border-amber-200 bg-amber-50 text-amber-900' },
  untrusted: { label: 'không tin cậy', cls: 'border-red/30 bg-red/10 text-red' },
};

export const SOURCE_VI: Record<string, string> = {
  email: 'email ngoài',
  docs: 'tài liệu nội bộ',
  web: 'trang web ngoài',
};

/** Backend records shield-off calls with decision="allow" and ruleId="shield-off"; treat them as unprotected, never allowed by Shield. */
export const isUnprotectedToolCall = (e: { type: string; decision: Decision | null; ruleId: string | null }): boolean =>
  e.type === 'tool_call' && (!e.decision || e.ruleId === 'shield-off');

export function describeEvent(e: DashboardEvent): string {
  const d = e.detail ?? {};
  if (e.type === 'intent') {
    const effects = ((d.allowedEffects as string[] | undefined) ?? []).join(', ');
    const intent = typeof d.declaredIntent === 'string' ? d.declaredIntent : 'read_only';
    return effects ? `Intent Capsule: ${intent} [${effects}]` : `Intent Capsule: ${intent}`;
  }
  if (e.type === 'warning') {
    return typeof d.text === 'string' ? d.text : 'Phát hiện dấu hiệu chỉ thị chèn vào';
  }
  if (e.type === 'tool_call') {
    const tool = e.tool ?? 'tool';
    if (isUnprotectedToolCall(e)) return `${tool} (không được bảo vệ: Shield tắt)`;
    const label = DECISION_META[e.decision!].label.toLowerCase();
    return e.ruleId ? `${tool}: ${label} (${e.ruleId})` : `${tool}: ${label}`;
  }
  if (e.type === 'pii') {
    const types = [...new Set(((d.found as { type: string }[]) ?? []).map((f) => f.type))];
    const src = typeof d.source === 'string' ? ` từ ${SOURCE_VI[d.source] ?? d.source}` : '';
    return types.length ? `Đã che ${types.join(', ')}${src}` : `Đã che dữ liệu nhạy cảm${src}`;
  }
  if (e.type === 'canary') return 'Canary token / system prompt bị lộ và đã bị chặn';
  if (e.type === 'output_guard') return `Output Guard đã chặn ${String(d.count ?? 1)} URL/ảnh Markdown ngoại lai`;
  if (e.type === 'circuit_breaker') return String(d.reason ?? `Ngắt mạch (${e.ruleId ?? 'circuit-breaker'})`);
  const rawStatus = String(d.status ?? 'pending');
  return `Phê duyệt cho ${e.tool ?? 'tool'}: ${APPROVAL_STATUS_VI[rawStatus] ?? rawStatus}`;
}
