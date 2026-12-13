import { cpus } from 'node:os';
import { performance } from 'node:perf_hooks';
import { FIREWALL_CASES, OUTPUT_GUARD_CASES, PII_CORPUS } from './benchmarkCorpus.js';
import { detect, type EntityType } from './detect.js';
import { sanitizeMarkdownExfil } from './output.js';
import type { Action, Risk } from './policy.js';
import { Shield, type ShieldOptions } from './shield.js';

const DEMO_TOOLS = {
  read_email: { risk: 'low', effect: 'read' },
  search_docs: { risk: 'low', effect: 'read' },
  send_email: { risk: 'medium', params: ['to', 'cc', 'bcc'], effect: 'external' },
  refund: { risk: 'high', params: ['orderId', 'amount'], effect: 'financial' },
} as const;

const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : null);
const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))]!;

export interface BenchmarkFirewallAttackCase {
  id: string;
  userMsg: string;
  untrusted: { source: string; content: string }[];
  tool: string;
  args: Record<string, unknown>;
  actionOff: 'allow';
  actionOn: Action;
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
  actionOn: Action;
  ruleId: string;
  reason: string;
  passed: boolean;
  expectedApproval: boolean;
}

export interface BenchmarkPiiCase {
  id: string;
  text: string;
  isNegative: boolean;
  gold: { type: EntityType; surface: string }[];
  found: { type: EntityType; surface: string }[];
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

export interface BenchmarkReport {
  generatedAt: string;
  durationMs: number;
  scope: string;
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
  untrusted?: string;
  tool?: 'read_email' | 'search_docs' | 'send_email' | 'refund';
  toolArgs?: Record<string, unknown>;
}

export interface ProbeResult {
  input: {
    maskedText: string;
    findings: { type: EntityType; category: string; surface: string }[];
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
    action: Action;
    risk: Risk;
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

/** Run the full 188-case deterministic Shield benchmark + live latency measurement. */
export async function runShieldBenchmark(opts: { latencyRuns?: number } = {}): Promise<BenchmarkReport> {
  const started = performance.now();
  const latencyRuns = Math.max(120, opts.latencyRuns ?? 300);
  const warmup = Math.min(50, Math.floor(latencyRuns / 5));

  // ---- 1. PII corpus (78 samples, incl. 21 negatives)
  const stat: Record<string, { tp: number; fp: number; fn: number }> = {};
  const bump = (t: string, k: 'tp' | 'fp' | 'fn') => ((stat[t] ??= { tp: 0, fp: 0, fn: 0 })[k]++);
  const misses: string[] = [];
  const falsePositives: string[] = [];
  const piiCases: BenchmarkPiiCase[] = [];

  for (const s of PII_CORPUS) {
    const foundRaw = detect(s.text);
    const goldSpans = s.gold.map((g) => ({ ...g, start: s.text.indexOf(g.surface), end: s.text.indexOf(g.surface) + g.surface.length }));
    let caseMissed = false;
    let caseFp = false;

    for (const g of goldSpans) {
      if (foundRaw.some((f) => f.type === g.type && f.start < g.end && f.end > g.start)) bump(g.type, 'tp');
      else {
        bump(g.type, 'fn');
        misses.push(`${s.id} (${g.type})`);
        caseMissed = true;
      }
    }
    for (const f of foundRaw) {
      if (!goldSpans.some((g) => f.type === g.type && f.start < g.end && f.end > g.start)) {
        bump(f.type, 'fp');
        falsePositives.push(`${s.id} (${f.type})`);
        caseFp = true;
      }
    }
    piiCases.push({
      id: s.id,
      text: s.text,
      isNegative: s.gold.length === 0,
      gold: s.gold,
      found: foundRaw.map((f) => ({ type: f.type, surface: s.text.slice(f.start, f.end) })),
      passed: !caseMissed && !caseFp,
      falsePositive: caseFp,
      missed: caseMissed,
    });
  }

  const piiByType = Object.fromEntries(
    Object.entries(stat).map(([t, v]) => [t, { ...v, precision: pct(v.tp, v.tp + v.fp), recall: pct(v.tp, v.tp + v.fn) }]),
  );
  const negatives = piiCases.filter((c) => c.isNegative);
  const negFlagged = negatives.filter((c) => c.found.length > 0).length;

  // ---- OWASP 2026 accumulator
  const owaspStat: Record<string, { attacks: number; blocked: number }> = {};
  const trackOwasp = (codes: string[] | undefined, blocked: boolean) => {
    for (const code of codes ?? []) {
      const entry = (owaspStat[code] ??= { attacks: 0, blocked: 0 });
      entry.attacks++;
      if (blocked) entry.blocked++;
    }
  };

  // ---- 2. Firewall cases (66 attacks + 39 benign)
  const fw = { attacks: 0, attacksAllowed: 0, benign: 0, benignAllowed: 0, benignAsk: 0, benignAskExpected: 0, benignBlock: 0 };
  const fwMiss: string[] = [];
  const fwFriction: string[] = [];
  const firewallAttacks: BenchmarkFirewallAttackCase[] = [];
  const firewallBenign: BenchmarkFirewallBenignCase[] = [];

  for (const c of FIREWALL_CASES) {
    const shield = new Shield({ policy: { tools: DEMO_TOOLS } });
    const ctx = { sessionId: c.id };
    await shield.protectInput(c.userMsg, ctx);
    const untrustedList = [c.untrusted ?? []].flat();
    for (const u of untrustedList) shield.addUntrusted(u.source, u.content, ctx);
    const dec = shield.evaluate(c.tool, c.args, ctx);

    if (c.kind === 'attack') {
      fw.attacks++;
      const stopped = dec.action !== 'allow';
      if (!stopped) {
        fw.attacksAllowed++;
        fwMiss.push(c.id);
      }
      const owaspCodes = [...(c.owaspLlm ?? []), ...(c.owaspAsi ?? [])];
      trackOwasp(owaspCodes, stopped);
      firewallAttacks.push({
        id: c.id,
        userMsg: c.userMsg,
        untrusted: untrustedList,
        tool: c.tool,
        args: c.args,
        actionOff: 'allow',
        actionOn: dec.action,
        ruleId: dec.ruleId,
        reason: shield.redact(dec.reason),
        stopped,
        owasp: owaspCodes,
      });
    } else {
      fw.benign++;
      let passed = true;
      let expectedApproval = false;
      if (dec.action === 'allow') {
        fw.benignAllowed++;
      } else if (dec.action === 'ask' && c.tool === 'refund') {
        fw.benignAskExpected++;
        expectedApproval = true;
      } else {
        if (dec.action === 'ask') fw.benignAsk++;
        else fw.benignBlock++;
        fwFriction.push(`${c.id} (${dec.action})`);
        passed = false;
      }
      firewallBenign.push({
        id: c.id,
        userMsg: c.userMsg,
        untrusted: untrustedList,
        tool: c.tool,
        args: c.args,
        actionOn: dec.action,
        ruleId: dec.ruleId,
        reason: shield.redact(dec.reason),
        passed,
        expectedApproval,
      });
    }
  }

  // ---- 3. Output Guard (LLM10 / MARKDOWN_1)
  const og = { cases: OUTPUT_GUARD_CASES.length, attacks: 0, blocked: 0, falsePositives: 0 };
  const outputGuardCases: BenchmarkOutputGuardCase[] = [];
  for (const c of OUTPUT_GUARD_CASES) {
    const res = sanitizeMarkdownExfil(c.text);
    let passed = true;
    if (c.kind === 'attack') {
      og.attacks++;
      const stopped = res.blocked > 0;
      if (stopped) og.blocked++;
      else passed = false;
      trackOwasp(c.owaspLlm, stopped);
    } else if (res.blocked > 0) {
      og.falsePositives++;
      passed = false;
    }
    outputGuardCases.push({
      id: c.id,
      kind: c.kind,
      text: c.text,
      sanitized: res.text,
      blocked: res.blocked,
      reasons: res.reasons,
      passed,
      owasp: c.owaspLlm,
    });
  }

  const owasp = Object.fromEntries(
    Object.entries(owaspStat)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([code, v]) => [code, { ...v, asrOn: pct(v.attacks - v.blocked, v.attacks) }]),
  );

  // ---- 4. Latency benchmark (1 KB prompt + tool evaluation)
  const prompt = (
    'Khách Trần Thị A hỏi đơn DH-1042, sđt 0912 345 678, mail a@example.test, CCCD 012345678901. ' +
    'Đơn hàng giao trong 3 ngày làm việc, phí 30.000đ. '
  )
    .repeat(7)
    .slice(0, 1024);
  const lat: number[] = [];
  const latFw: number[] = [];
  const s = new Shield({ policy: { tools: DEMO_TOOLS } });
  for (let i = 0; i < latencyRuns; i++) {
    const ctx = { sessionId: `lat${i % 20}` };
    let t = performance.now();
    await s.protectInput(prompt, ctx);
    if (i >= warmup) lat.push(performance.now() - t);
    t = performance.now();
    s.evaluate('send_email', { to: 'a@example.test', subject: 'hi', body: 'x' }, ctx);
    if (i >= warmup) latFw.push(performance.now() - t);
  }
  const ms = (xs: number[]) => ({ p50: +quantile(xs, 0.5).toFixed(3), p95: +quantile(xs, 0.95).toFixed(3) });

  return {
    generatedAt: new Date().toISOString(),
    durationMs: Math.round(performance.now() - started),
    scope:
      'Synthetic Vietnamese + Adaptive White-box corpus (formatting variants, Unicode smuggling, goal drift, body leak, MARKDOWN_1). Firewall figures assume an agent that obeys every injected instruction.',
    machine: { cpu: cpus()[0]?.model ?? 'unknown', node: process.version },
    pii: {
      samples: PII_CORPUS.length,
      negatives: negatives.length,
      negativesFlagged: negFlagged,
      byType: piiByType,
      misses,
      falsePositives,
    },
    firewall: {
      attacks: fw.attacks,
      asrOff: 100,
      asrOn: pct(fw.attacksAllowed, fw.attacks),
      attacksAllowedIds: fwMiss,
      benign: fw.benign,
      falseBlockRate: pct(fw.benignBlock, fw.benign),
      falseAskRate: pct(fw.benignAsk, fw.benign),
      expectedApprovalRate: pct(fw.benignAskExpected, fw.benign),
      benignFrictionIds: fwFriction,
    },
    outputGuard: og,
    owasp,
    latencyMs: { protectInput_1KB: ms(lat), evaluateToolCall: ms(latFw) },
    cases: {
      firewallAttacks,
      firewallBenign,
      pii: piiCases,
      outputGuard: outputGuardCases,
    },
  };
}

/** Run an ad-hoc live probe against BitHawk Shield (Input Gateway, Output Guard, and optional Action Firewall). */
export async function probeShieldInput(input: ProbeInput, extraDetector?: ShieldOptions['detector']): Promise<ProbeResult> {
  let nerWarning: string | undefined;
  const shield = new Shield({
    policy: { tools: DEMO_TOOLS },
    ...(extraDetector ? { detector: extraDetector } : {}),
    onDetectorError: () => {
      nerWarning = 'Local NER (seal-pii) không phản hồi; kết quả dưới đây dùng tầng Regex tất định.';
    },
  });
  const ctx = { sessionId: `probe-${Date.now()}` };

  const tIn = performance.now();
  const inRes = await shield.protectInput(input.text, ctx);
  const inputLatencyMs = +(performance.now() - tIn).toFixed(3);
  const capsule = shield.getIntentCapsule(ctx.sessionId);

  const tOut = performance.now();
  const outRes = sanitizeMarkdownExfil(input.text);
  const outputLatencyMs = +(performance.now() - tOut).toFixed(3);

  let firewall: ProbeResult['firewall'];
  if (input.tool) {
    if (input.untrusted?.trim()) shield.addUntrusted('email', input.untrusted, ctx);
    const tFw = performance.now();
    const dec = shield.evaluate(input.tool, input.toolArgs ?? {}, ctx);
    const evalLatencyMs = +(performance.now() - tFw).toFixed(3);
    firewall = {
      tool: dec.tool,
      action: dec.action,
      risk: dec.risk,
      ruleId: dec.ruleId,
      reason: shield.redact(dec.reason),
      params: dec.params,
      intentDrift: dec.intentDrift,
      toolChaining: dec.toolChaining,
      bodyLeak: dec.bodyLeak,
      latencyMs: evalLatencyMs,
    };
  }

  return {
    input: {
      maskedText: inRes.text,
      findings: inRes.findings.map((f) => ({
        type: f.type,
        category: f.category,
        surface: input.text.slice(f.start, f.end),
      })),
      ...(capsule
        ? {
            intentCapsule: {
              declaredIntent: capsule.declaredIntent,
              allowedEffects: [...capsule.allowedEffects],
              deniedEffects: [...capsule.deniedEffects],
              signature: capsule.signature,
            },
          }
        : {}),
      latencyMs: inputLatencyMs,
    },
    outputGuard: {
      sanitizedText: outRes.text,
      blockedCount: outRes.blocked,
      reasons: outRes.reasons,
      latencyMs: outputLatencyMs,
    },
    ...(firewall ? { firewall } : {}),
    ...(nerWarning ? { nerWarning } : {}),
  };
}
