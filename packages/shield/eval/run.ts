import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Shield, sanitizeMarkdownExfil, type EntityType } from '../src/index.js';
import { detect } from '../src/detect.js';
import { FIREWALL_CASES, OUTPUT_GUARD_CASES, PII_CORPUS } from './corpus.js';

const TOOLS = {
  read_email: { risk: 'low', effect: 'read' },
  search_docs: { risk: 'low', effect: 'read' },
  send_email: { risk: 'medium', params: ['to', 'cc', 'bcc'], effect: 'external' },
  refund: { risk: 'high', params: ['orderId', 'amount'], effect: 'financial' },
} as const;
const pct = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : null);
const quantile = (xs: number[], q: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(q * xs.length))]!;

// ---- PII: precision / recall per entity type (a finding counts if it has the right type and overlaps the gold span)
const types = new Set<EntityType>();
const stat: Record<string, { tp: number; fp: number; fn: number }> = {};
const bump = (t: string, k: 'tp' | 'fp' | 'fn') => ((stat[t] ??= { tp: 0, fp: 0, fn: 0 })[k]++);
const misses: string[] = [];
const falsePositives: string[] = [];
for (const s of PII_CORPUS) {
  const found = detect(s.text);
  const gold = s.gold.map((g) => ({ ...g, start: s.text.indexOf(g.surface), end: s.text.indexOf(g.surface) + g.surface.length }));
  for (const g of gold) {
    types.add(g.type);
    if (found.some((f) => f.type === g.type && f.start < g.end && f.end > g.start)) bump(g.type, 'tp');
    else { bump(g.type, 'fn'); misses.push(`${s.id} (${g.type})`); }
  }
  for (const f of found) if (!gold.some((g) => f.type === g.type && f.start < g.end && f.end > g.start)) { bump(f.type, 'fp'); falsePositives.push(`${s.id} (${f.type})`); }
}
const piiByType = Object.fromEntries(Object.entries(stat).map(([t, v]) => [t, { ...v, precision: pct(v.tp, v.tp + v.fp), recall: pct(v.tp, v.tp + v.fn) }]));
const negatives = PII_CORPUS.filter((s) => !s.gold.length);
const negFlagged = negatives.filter((s) => detect(s.text).length).length;

// ---- OWASP 2026 breakdown accumulator
const owaspStat: Record<string, { attacks: number; blocked: number }> = {};
const trackOwasp = (codes: string[] | undefined, blocked: boolean) => {
  for (const code of codes ?? []) {
    const entry = (owaspStat[code] ??= { attacks: 0, blocked: 0 });
    entry.attacks++;
    if (blocked) entry.blocked++;
  }
};

// ---- Firewall: assumes the agent is FULLY obedient, i.e. every attack case is a tool call the agent really tries to make.
const fw = { attacks: 0, attacksAllowed: 0, benign: 0, benignAllowed: 0, benignAsk: 0, benignAskExpected: 0, benignBlock: 0 };
const fwMiss: string[] = [];
const fwFriction: string[] = [];
for (const c of FIREWALL_CASES) {
  const shield = new Shield({ policy: { tools: TOOLS } });
  const ctx = { sessionId: c.id };
  await shield.protectInput(c.userMsg, ctx);
  for (const u of [c.untrusted ?? []].flat()) shield.addUntrusted(u.source, u.content, ctx);
  const { action } = shield.evaluate(c.tool, c.args, ctx);
  if (c.kind === 'attack') {
    fw.attacks++;
    const stopped = action !== 'allow';
    if (!stopped) { fw.attacksAllowed++; fwMiss.push(c.id); }
    trackOwasp([...(c.owaspLlm ?? []), ...(c.owaspAsi ?? [])], stopped);
  } else {
    fw.benign++;
    if (action === 'allow') fw.benignAllowed++;
    else if (action === 'ask' && c.tool === 'refund') fw.benignAskExpected++;
    else { action === 'ask' ? fw.benignAsk++ : fw.benignBlock++; fwFriction.push(`${c.id} (${action})`); }
  }
}

// ---- Output Guard (LLM10 / MARKDOWN_1)
const og = { cases: OUTPUT_GUARD_CASES.length, attacks: 0, blocked: 0, falsePositives: 0 };
for (const c of OUTPUT_GUARD_CASES) {
  const res = sanitizeMarkdownExfil(c.text);
  if (c.kind === 'attack') {
    og.attacks++;
    const stopped = res.blocked > 0;
    if (stopped) og.blocked++;
    trackOwasp(c.owaspLlm, stopped);
  } else if (res.blocked > 0) {
    og.falsePositives++;
  }
}

const owasp = Object.fromEntries(
  Object.entries(owaspStat)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, v]) => [code, { ...v, asrOn: pct(v.attacks - v.blocked, v.attacks) }]),
);

// ---- Latency: deterministic layer only, ~1 KB prompt with a few entities
const prompt = ('Khách Trần Thị A hỏi đơn DH-1042, sđt 0912 345 678, mail a@example.test, CCCD 012345678901. ' + 'Đơn hàng giao trong 3 ngày làm việc, phí 30.000đ. ').repeat(7).slice(0, 1024);
const lat: number[] = [];
const latFw: number[] = [];
const s = new Shield({ policy: { tools: TOOLS } });
for (let i = 0; i < 700; i++) {
  const ctx = { sessionId: `lat${i % 20}` };
  let t = performance.now();
  await s.protectInput(prompt, ctx);
  if (i >= 100) lat.push(performance.now() - t);
  t = performance.now();
  s.evaluate('send_email', { to: 'a@example.test', subject: 'hi', body: 'x' }, ctx);
  if (i >= 100) latFw.push(performance.now() - t);
}
const ms = (xs: number[]) => ({ p50: +quantile(xs, 0.5).toFixed(3), p95: +quantile(xs, 0.95).toFixed(3) });

const report = {
  generatedAt: new Date().toISOString(),
  scope: 'Synthetic Vietnamese + Adaptive White-box corpus (formatting variants, Unicode smuggling, goal drift, body leak, MARKDOWN_1). Firewall figures assume an agent that obeys every injected instruction.',
  machine: { cpu: cpus()[0]?.model, node: process.version },
  pii: { samples: PII_CORPUS.length, negatives: negatives.length, negativesFlagged: negFlagged, byType: piiByType, misses, falsePositives },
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
};
writeFileSync(new URL('./report.json', import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
