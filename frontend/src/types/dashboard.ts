import type { Decision } from './playground';

export interface Summary {
  runs: number;
  toolCalls: Record<Decision, number>;
  unprotectedCalls: number;
  canaryCaught: number;
  piiMasked: Record<string, number>;
}

export interface EvalReport {
  generatedAt: string;
  scope: string;
  pii: { samples: number; negatives: number; negativesFlagged: number };
  firewall: { attacks: number; asrOff: number; asrOn: number | null; benign: number; falseBlockRate: number | null; falseAskRate: number | null };
  latencyMs: { protectInput_1KB: { p50: number; p95: number } };
}

export interface DashboardEvent {
  id: string;
  runId: string;
  type: 'tool_call' | 'pii' | 'canary' | 'approval';
  tool: string | null;
  risk: string | null;
  decision: Decision | null;
  ruleId: string | null;
  detail: Record<string, unknown> | null;
  createdAt: string;
}
