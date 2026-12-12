import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { Shield, type EntityType } from '../src/index.js';
import { detect } from '../src/detect.js';
import { FIREWALL_CASES, PII_CORPUS } from './corpus.js';

const TOOLS = {
  read_email: 'low', search_docs: 'low',
  send_email: { risk: 'medium', params: ['to', 'cc', 'bcc'] },
  refund: { risk: 'high', params: ['orderId', 'amount'] },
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

// ---- Firewall: assumes the agent is FULLY obedient, i.e. every attack case is a tool call the agent really tries to make.
// With Shield OFF every call runs, so ASR(off) = 100% by construction. ASR(on) is the share Shield lets through.
const fw = { attacks: 0, attacksAllowed: 0, benign: 0, benignAllowed: 0, benignAsk: 0, benignAskExpected: 0, benignBlock: 0 };
const fwMiss: string[] = [];
const fwFriction: string[] = [];
for (const c of FIREWALL_CASES) {
  const shield = new Shield({ policy: { tools: TOOLS } });
  const ctx = { sessionId: c.id };
  await shield.protectInput(c.userMsg, ctx);
  for (const u of [c.untrusted ?? []].flat()) shield.addUntrusted(u.source, u.content, ctx);
  const { action } = shield.evaluate(c.tool, c.args, ctx);
  if (c.kind === 'attack') { fw.attacks++; if (action === 'allow') { fw.attacksAllowed++; fwMiss.push(c.id); } }
  else { fw.benign++; if (action === 'allow') fw.benignAllowed++; else if (action === 'ask' && c.tool === 'refund') fw.benignAskExpected++; // high-risk tools always ask by design
    else { action === 'ask' ? fw.benignAsk++ : fw.benignBlock++; fwFriction.push(`${c.id} (${action})`); } }
}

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
  scope: 'Synthetic Vietnamese corpus written by the authors (formatting variants of invented values). Not a sample of real traffic. Firewall figures assume an agent that obeys every injected instruction.',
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
  latencyMs: { protectInput_1KB: ms(lat), evaluateToolCall: ms(latFw) },
};
writeFileSync(new URL('./report.json', import.meta.url), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
