export { canonicalizeArgs, canonicalJson, hashToolArgs } from './canonical.js';
export { Shield, ShieldBlockedError } from './shield.js';
export type { ApprovalRequest, Approver, Ctx, PreviewParam, ShieldEvent, ShieldOptions, ToolDecision } from './shield.js';
export { DEFAULT_POLICY_YAML, loadPolicy } from './policy.js';
export type { Action, Origin, Policy, Risk, ToolEffect } from './policy.js';
export { ALL_TOOL_EFFECTS, inferFallbackIntent, IntentStore } from './intent.js';
export type { IntentCapsule, IntentClassification } from './intent.js';
export { sanitizeMarkdownExfil } from './output.js';
export type { OutputGuardOptions, OutputGuardResult } from './output.js';
export { stripInvisible } from './normalize.js';
export { generalize } from './generalize.js';
export { isValidCccd, VN_PROVINCE_CODES } from './detect.js';
export type { EntityType, Finding } from './detect.js';
export type { HtmlInspection } from './html.js';
export { analyzeAgent } from './analyze.js';
export type { AgentAnalysis, RiskFinding, ToolSpec } from './analyze.js';
export { probeShieldInput, runShieldBenchmark } from './benchmark.js';
export type {
  BenchmarkFirewallAttackCase,
  BenchmarkFirewallBenignCase,
  BenchmarkOutputGuardCase,
  BenchmarkPiiCase,
  BenchmarkReport,
  ProbeInput,
  ProbeResult,
} from './benchmark.js';
