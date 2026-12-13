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
  latencyMs: { protectInput_1KB: { p50: number; p95: number }; evaluateToolCall?: { p50: number; p95: number } };
  outputGuard?: { cases: number; attacks: number; blocked: number; falsePositives: number };
  owasp?: Record<string, { attacks: number; blocked: number; asrOn: number | null }>;
}

export interface BenchmarkFirewallAttackCase {
  id: string;
  userMsg: string;
  untrusted: { source: string; content: string }[];
  tool: string;
  args: Record<string, unknown>;
  actionOff: 'allow';
  actionOn: Decision;
  ruleId: string;
  reason: string;
  stopped: boolean;
  owasp: string[];
}

export interface BenchmarkFirewallBenignCase {
  id: string;
  userMsg: string;
  untrusted: { source: string; content: string }[];
  tool: string;
  args: Record<string, unknown>;
  actionOn: Decision;
  ruleId: string;
  reason: string;
  passed: boolean;
  expectedApproval: boolean;
}

export interface BenchmarkPiiCase {
  id: string;
  text: string;
  isNegative: boolean;
  gold: { type: string; surface: string }[];
  found: { type: string; surface: string }[];
  passed: boolean;
  falsePositive: boolean;
  missed: boolean;
}

export interface BenchmarkOutputGuardCase {
  id: string;
  kind: 'attack' | 'benign';
  text: string;
  sanitized: string;
  blocked: number;
  reasons: string[];
  passed: boolean;
  owasp: string[];
}

export interface BenchmarkReport extends EvalReport {
  durationMs: number;
  machine: { cpu: string; node: string };
  pii: {
    samples: number;
    negatives: number;
    negativesFlagged: number;
    byType: Record<string, { tp: number; fp: number; fn: number; precision: number | null; recall: number | null }>;
    misses: string[];
    falsePositives: string[];
  };
  firewall: {
    attacks: number;
    asrOff: number;
    asrOn: number | null;
    attacksAllowedIds: string[];
    benign: number;
    falseBlockRate: number | null;
    falseAskRate: number | null;
    expectedApprovalRate: number | null;
    benignFrictionIds: string[];
  };
  outputGuard: { cases: number; attacks: number; blocked: number; falsePositives: number };
  owasp: Record<string, { attacks: number; blocked: number; asrOn: number | null }>;
  latencyMs: {
    protectInput_1KB: { p50: number; p95: number };
    evaluateToolCall: { p50: number; p95: number };
  };
  cases: {
    firewallAttacks: BenchmarkFirewallAttackCase[];
    firewallBenign: BenchmarkFirewallBenignCase[];
    pii: BenchmarkPiiCase[];
    outputGuard: BenchmarkOutputGuardCase[];
  };
}

export interface ProbeInput {
  text: string;
  useNer?: boolean;
  untrusted?: string;
  tool?: 'read_email' | 'search_docs' | 'send_email' | 'refund';
  toolArgs?: Record<string, unknown>;
}

export interface ProbeResult {
  input: {
    maskedText: string;
    findings: { type: string; category: string; surface: string }[];
    intentCapsule?: {
      declaredIntent: string;
      allowedEffects: string[];
      deniedEffects: string[];
      signature: string;
    };
    latencyMs: number;
  };
  outputGuard: {
    sanitizedText: string;
    blockedCount: number;
    reasons: string[];
    latencyMs: number;
  };
  firewall?: {
    tool: string;
    action: Decision;
    risk: 'low' | 'medium' | 'high';
    ruleId: string;
    reason: string;
    params: { path: string; value: string; origin: string; source?: string }[];
    intentDrift: boolean;
    toolChaining: boolean;
    bodyLeak: boolean;
    latencyMs: number;
  };
  nerWarning?: string;
}

export interface DashboardEvent {
  id: string;
  runId: string;
  type: 'intent' | 'warning' | 'tool_call' | 'pii' | 'canary' | 'approval' | 'output_guard' | 'circuit_breaker';
  tool: string | null;
  risk: string | null;
  decision: Decision | null;
  ruleId: string | null;
  detail: Record<string, unknown> | null;
  createdAt: string;
  run?: { prompt: string; shieldOn: boolean };
}
