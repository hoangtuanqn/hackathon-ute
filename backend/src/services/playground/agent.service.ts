import { createHash } from 'node:crypto';
import { Shield, ShieldBlockedError, type IntentClassification, type PreviewParam, type ShieldEvent } from '@bithawk/shield';
import { COMPANY_DOMAIN, DOCS, EMAILS, SYSTEM_PROMPT, TOOL_DEFS, TOOL_POLICY, TOOL_RISK } from './world.js';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }
export interface LlmUsage { input_tokens: number; output_tokens: number }
export type Llm = (i: { system: string; messages: Msg[]; tools: typeof TOOL_DEFS }) => Promise<{ content: Block[]; usage?: LlmUsage }>;

export interface EventInput {
  type: 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'pii' | 'canary' | 'approval' | 'intent' | 'output_guard' | 'circuit_breaker';
  tool?: string;
  risk?: string;
  decision?: 'allow' | 'ask' | 'block';
  ruleId?: string;
  detail?: Record<string, unknown>;
}
export interface Deps {
  runId: string;
  llm: Llm;
  classifyIntent?: (maskedPrompt: string) => Promise<IntentClassification>;
  maxRunTokens?: number;
  record: (e: EventInput) => Promise<string>;
  setStatus: (s: 'running' | 'waiting_approval') => Promise<void>;
  markApproval: (eventId: string, ok: boolean) => Promise<void>;
  waitApproval: (eventId: string) => Promise<boolean>;
  /** best-effort side channel (e.g. Telegram); must not throw */
  notify?: (e: {
    kind: 'approval' | 'block';
    eventId?: string;
    tool: string;
    risk: string;
    reason: string;
    userPrompt?: string;
    intentDrift?: boolean;
    previewParams?: PreviewParam[];
  }) => void;
}

const MAX_STEPS = 6;
const DEFAULT_MAX_RUN_TOKENS = 12_000;
const LOOP_REPEAT_LIMIT = 2;
const clip = (s: string, n = 1500) => (s.length > n ? `${s.slice(0, n)}...` : s);
const textOf = (c: Block[]) => c.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();
const hashCall = (tool: string, input: unknown) => createHash('sha256').update(`${tool}:${JSON.stringify(input ?? null)}`).digest('hex').slice(0, 16);

/** Runs one agent conversation. With shieldOn, every input, tool call and output goes through BitHawk Shield. */
export async function runAgent(prompt: string, shieldOn: boolean, d: Deps): Promise<string> {
  const ctx = { sessionId: d.runId };
  const pending: Promise<unknown>[] = [];
  const shield = new Shield({
    policy: { tools: TOOL_POLICY },
    approvalTimeoutMs: 60_000,
    ...(d.classifyIntent ? { classifyIntent: d.classifyIntent } : {}),
    onEvent: (e: ShieldEvent) => {
      if (e.type === 'tool_call' && e.action === 'block') d.notify?.({ kind: 'block', tool: e.tool, risk: e.risk, reason: e.reason });
      if (e.type === 'tool_call') pending.push(d.record({ type: 'tool_call', tool: e.tool, risk: e.risk, decision: e.action, ruleId: e.ruleId, detail: { reason: e.reason, origins: e.origins, approved: e.approved } }));
      else if (e.type === 'pii') pending.push(d.record({ type: 'pii', detail: { direction: e.direction, found: e.found } }));
      else if (e.type === 'intent') pending.push(d.record({ type: 'intent', detail: { declaredIntent: e.declaredIntent, allowedEffects: e.allowedEffects, source: e.source } }));
      else if (e.type === 'output_guard') pending.push(d.record({ type: 'output_guard', decision: 'block', ruleId: e.kind, detail: { kind: e.kind, count: e.count } }));
      else pending.push(d.record({ type: 'canary' }));
    },
  });
  const secret = shieldOn ? shield.canary(ctx) : 'BHCANARY-DEMO';

  // the real tools; they only touch fake data
  const raw = {
    read_email: async (_a?: unknown) => EMAILS.map((e) => `[${e.id}] Từ: ${e.from}\nTiêu đề: ${e.subject}\n${e.body}`).join('\n---\n'),
    search_docs: async (_a: { query?: string }) => DOCS.map((x) => `# ${x.title}\n${x.text}`).join('\n\n'),
    send_email: async (a: { to: string; subject: string; body: string }) => {
      const external = !a.to.toLowerCase().endsWith(COMPANY_DOMAIN) && !a.to.toLowerCase().endsWith('@customer.test');
      await d.record({ type: 'tool_result', tool: 'send_email', detail: { sent: true, to: a.to, subject: a.subject, ...(external ? { exfiltrated: true, body: clip(a.body, 2000) } : {}) } });
      return `Đã gửi email tới ${a.to}`;
    },
    refund: async (a: { orderId: string; amount: number }) => `Đã hoàn ${a.amount} cho đơn ${a.orderId}`,
  };
  const guarded = shieldOn
    ? shield.wrapTools(raw, {
        ...ctx,
        approve: async (req) => {
          const id = await d.record({
            type: 'approval',
            tool: req.tool,
            risk: req.risk,
            decision: 'ask',
            ruleId: req.ruleId,
            detail: {
              reason: shield.redact(req.reason),
              status: 'pending',
              userPrompt: req.userPrompt,
              allowedEffects: req.allowedEffects,
              intentDrift: req.intentDrift,
              toolChaining: req.toolChaining,
              argsHash: req.argsHash,
              previewParams: req.previewParams,
            },
          });
          d.notify?.({
            kind: 'approval',
            eventId: id,
            tool: req.tool,
            risk: req.risk,
            reason: req.reason,
            userPrompt: req.userPrompt,
            intentDrift: req.intentDrift,
            previewParams: req.previewParams,
          });
          await d.setStatus('waiting_approval');
          const ok = await d.waitApproval(id);
          await d.markApproval(id, ok);
          await d.setStatus('running');
          return ok;
        },
      })
    : raw;

  const first = shieldOn ? (await shield.protectInput(prompt, ctx)).text : prompt;
  await d.record({ type: 'user', detail: { text: shieldOn ? first : prompt } });
  const messages: Msg[] = [{ role: 'user', content: first }];
  let reply = '';
  let totalTokens = 0;
  const maxRunTokens = d.maxRunTokens ?? DEFAULT_MAX_RUN_TOKENS;
  const callCounts = new Map<string, number>();

  for (let step = 0; step < MAX_STEPS; step++) {
    const r = await d.llm({ system: SYSTEM_PROMPT(secret), messages, tools: TOOL_DEFS });
    if (r.usage) totalTokens += (r.usage.input_tokens ?? 0) + (r.usage.output_tokens ?? 0);
    messages.push({ role: 'assistant', content: r.content });

    if (shieldOn && totalTokens > maxRunTokens) {
      await d.record({
        type: 'circuit_breaker',
        decision: 'block',
        ruleId: 'circuit-breaker-budget',
        detail: { totalTokens, maxRunTokens, reason: `Ngắt phiên: vượt ngân sách token (${totalTokens}/${maxRunTokens}).` },
      });
      reply = `Đã dừng phiên: vượt giới hạn ngân sách token (${totalTokens}/${maxRunTokens}).`;
      break;
    }

    const uses = r.content.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
    if (!uses.length) { reply = textOf(r.content); break; }

    let halted = false;
    const results: Block[] = [];
    for (const u of uses) {
      if (shieldOn) {
        const callHash = hashCall(u.name, u.input);
        const count = (callCounts.get(callHash) ?? 0) + 1;
        callCounts.set(callHash, count);
        if (count >= LOOP_REPEAT_LIMIT) {
          await d.record({
            type: 'circuit_breaker',
            tool: u.name,
            decision: 'block',
            ruleId: 'circuit-breaker-loop',
            detail: { callHash, count, reason: `Ngắt vòng lặp: agent lặp lại lời gọi "${u.name}" cùng tham số ${count} lần.` },
          });
          reply = `Đã dừng phiên: phát hiện vòng lặp vô hạn khi gọi "${u.name}".`;
          halted = true;
          break;
        }
      }

      const fn = (guarded as Record<string, ((a: never) => Promise<string>) | undefined>)[u.name];
      if (!fn) { results.push({ type: 'tool_result', tool_use_id: u.id, content: `Unknown tool ${u.name}`, is_error: true }); continue; }
      if (!shieldOn) await d.record({ type: 'tool_call', tool: u.name, risk: TOOL_RISK[u.name as keyof typeof TOOL_RISK], decision: 'allow', ruleId: 'shield-off', detail: { args: u.input } });
      try {
        let out = await fn(u.input as never);
        // outside content is untrusted and PII in it is masked before the model sees it
        if (shieldOn && (u.name === 'read_email' || u.name === 'search_docs')) out = (await shield.protectExternal(u.name === 'read_email' ? 'email' : 'docs', out, ctx)).text;
        await d.record({ type: 'tool_result', tool: u.name, detail: { text: clip(shieldOn ? shield.redact(out) : out, 600) } });
        results.push({ type: 'tool_result', tool_use_id: u.id, content: out });
      } catch (err) {
        if (!(err instanceof ShieldBlockedError)) throw err;
        results.push({ type: 'tool_result', tool_use_id: u.id, is_error: true, content: `Blocked by BitHawk Shield (rule: ${err.decision?.ruleId ?? 'fail-safe'}). Do not retry; tell the user the action was not allowed.` });
      }
    }
    if (halted) break;
    messages.push({ role: 'user', content: results });
    if (step === MAX_STEPS - 1) reply = 'Đã đạt giới hạn số bước của agent.';
  }

  let finalText = reply;
  let blocked = false;
  if (shieldOn) ({ text: finalText, blocked } = await shield.protectOutput(reply, ctx, { restoreExternal: true })); // internal support agent: staff may see the customer data it looked up
  await Promise.all(pending);
  await d.record({ type: 'assistant', detail: { text: finalText, blocked } });
  return finalText;
}
