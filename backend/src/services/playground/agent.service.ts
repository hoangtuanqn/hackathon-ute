import { Shield, ShieldBlockedError, type ShieldEvent, type ShieldOptions } from '@bithawk/shield';
import { COMPANY_DOMAIN, DOCS, EMAILS, SYSTEM_PROMPT, TOOL_DEFS, TOOL_POLICY, TOOL_RISK } from './world.js';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }
export type Llm = (i: { system: string; messages: Msg[]; tools: typeof TOOL_DEFS }) => Promise<{ content: Block[] }>;

export interface EventInput {
  type: 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'pii' | 'canary' | 'approval' | 'warning';
  tool?: string;
  risk?: string;
  decision?: 'allow' | 'ask' | 'block';
  ruleId?: string;
  detail?: Record<string, unknown>;
}
export interface Deps {
  runId: string;
  llm: Llm;
  /** LLM-based sensitive data detector; without it Shield uses patterns only */
  detector?: ShieldOptions['detector'];
  record: (e: EventInput) => Promise<string>;
  setStatus: (s: 'running' | 'waiting_approval') => Promise<void>;
  markApproval: (eventId: string, ok: boolean) => Promise<void>;
  waitApproval: (eventId: string) => Promise<boolean>;
  /** best-effort side channel (e.g. Telegram); must not throw */
  notify?: (e: { kind: 'approval' | 'block'; eventId?: string; tool: string; risk: string; reason: string }) => void;
}

const MAX_STEPS = 6;
const clip = (s: string, n = 1500) => (s.length > n ? `${s.slice(0, n)}...` : s);
const textOf = (c: Block[]) => c.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();

/** Runs one agent conversation. With shieldOn, every input, tool call and output goes through BitHawk Shield. */
export async function runAgent(prompt: string, shieldOn: boolean, d: Deps): Promise<string> {
  const ctx = { sessionId: d.runId };
  const pending: Promise<unknown>[] = [];
  let warned = false;
  const shield = new Shield({
    policy: { tools: TOOL_POLICY },
    detector: d.detector,
    onDetectorError: (err) => {
      console.error('PII detector failed', err);
      if (!warned) pending.push(d.record({ type: 'warning', detail: { text: 'Model phát hiện dữ liệu không phản hồi: lượt này chỉ che bằng mẫu regex, tên và địa chỉ có thể lọt.' } }));
      warned = true;
    },
    approvalTimeoutMs: 60_000,
    onEvent: (e: ShieldEvent) => {
      if (e.type === 'tool_call' && e.action === 'block') d.notify?.({ kind: 'block', tool: e.tool, risk: e.risk, reason: e.reason });
      if (e.type === 'tool_call') pending.push(d.record({ type: 'tool_call', tool: e.tool, risk: e.risk, decision: e.action, ruleId: e.ruleId, detail: { reason: e.reason, origins: e.origins, approved: e.approved } }));
      else if (e.type === 'pii') pending.push(d.record({ type: 'pii', detail: { direction: e.direction, found: e.found } }));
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
          const id = await d.record({ type: 'approval', tool: req.tool, risk: req.risk, decision: 'ask', ruleId: req.ruleId, detail: { reason: shield.redact(req.reason), status: 'pending' } });
          d.notify?.({ kind: 'approval', eventId: id, tool: req.tool, risk: req.risk, reason: req.reason });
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

  for (let step = 0; step < MAX_STEPS; step++) {
    const r = await d.llm({ system: SYSTEM_PROMPT(secret), messages, tools: TOOL_DEFS });
    messages.push({ role: 'assistant', content: r.content });
    const uses = r.content.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
    if (!uses.length) { reply = textOf(r.content); break; }

    const results: Block[] = [];
    for (const u of uses) {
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
