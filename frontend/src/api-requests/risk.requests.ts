import type { RiskResult, ToolForm } from '@/types/risk';
import { http } from '@/utils/axiosInstance';

const list = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean);

export const riskCheckRequest = (tools: ToolForm[]) =>
  http
    .post<RiskResult>('/risk-check', {
      tools: tools.map(({ params, allowed, ...t }) => ({ ...t, ...(list(params).length && { params: list(params) }), ...(list(allowed).length && { allowed: list(allowed) }) })),
    })
    .then((r) => r.data);
