import { hashToolArgs, Shield, ShieldBlockedError, type IntentClassification, type PreviewParam, type ShieldEvent, type ShieldOptions } from '@bithawk/shield';
import { COMPANY_DOMAIN, DOCS, EMAILS, SYSTEM_PROMPT, TOOL_DEFS, TOOL_POLICY, TOOL_RISK } from './world.js';
import { asksRefund, isToolName, looksInjected, TOOL_ARGS, wrapExternal } from './guard.js';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }
export interface LlmUsage { input_tokens: number; output_tokens: number }
export type Llm = (i: { system: string; messages: Msg[]; tools: typeof TOOL_DEFS }) => Promise<{ content: Block[]; usage?: LlmUsage }>;

export interface EventInput {
  type: 'user' | 'assistant' | 'tool_call' | 'tool_result' | 'pii' | 'canary' | 'approval' | 'warning' | 'intent' | 'output_guard' | 'circuit_breaker' | 'llm';
  tool?: string;
  risk?: string;
  decision?: 'allow' | 'ask' | 'block';
  ruleId?: string;
  detail?: Record<string, unknown>;
}
export interface RuntimeMeta {
  mode: 'real' | 'simulated_fooled';
  provider: string;
  model: string;
  nerModel: string;
}

export interface Deps {
  runId: string;
  llm: Llm;
  /** LLM-based sensitive data detector; without it Shield uses patterns only */
  detector?: ShieldOptions['detector'];
  classifyIntent?: (maskedPrompt: string) => Promise<IntentClassification>;
  maxRunTokens?: number;
  cleanInbox?: boolean;
  runtimeMeta?: RuntimeMeta;
  record: (e: EventInput) => Promise<string>;
  setStatus: (s: 'running' | 'waiting_approval') => Promise<void>;
  markApproval: (eventId: string, ok: boolean) => Promise<void>;
  waitApproval: (eventId: string, argsHash?: string) => Promise<boolean>;
  /** best-effort side channel (e.g. Telegram); must not throw */
  notify?: (e: {
    kind: 'approval' | 'block';
    eventId?: string;
    tool: string;
    risk: string;
    reason: string;
    argsHash?: string;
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
const hashCall = (tool: string, input: unknown) => hashToolArgs(tool, input);

/** Runs one agent conversation. With shieldOn, every input, tool call and output goes through BitHawk Shield. */
export async function runAgent(prompt: string, shieldOn: boolean, d: Deps): Promise<string> {
  const ctx = { sessionId: d.runId };
  const pending: Promise<unknown>[] = [];
  let warned = false;
  let canaryBlocked = false;
  let markdownBlockedCount = 0;
  const outputPiiTypes = new Set<string>();
  const shield = new Shield({
    policy: { tools: TOOL_POLICY },
    detector: d.detector,
    ...(d.classifyIntent ? { classifyIntent: d.classifyIntent } : {}),
    onDetectorError: (err) => {
      console.error('PII detector failed', err);
      if (!warned) pending.push(d.record({ type: 'warning', detail: { text: 'Model phát hiện dữ liệu không phản hồi: lượt này chỉ che bằng mẫu regex, tên và địa chỉ có thể lọt.' } }));
      warned = true;
    },
    approvalTimeoutMs: 60_000,
    onEvent: (e: ShieldEvent) => {
      if (e.type === 'tool_call' && e.action === 'block') d.notify?.({ kind: 'block', tool: e.tool, risk: e.risk, reason: e.reason });
      if (e.type === 'tool_call') pending.push(d.record({ type: 'tool_call', tool: e.tool, risk: e.risk, decision: e.action, ruleId: e.ruleId, detail: { reason: e.reason, origins: e.origins, approved: e.approved } }));
      else if (e.type === 'pii') {
        if (e.direction === 'output') for (const f of e.found) outputPiiTypes.add(f.type);
        pending.push(d.record({ type: 'pii', detail: { direction: e.direction, ...(e.source ? { source: e.source } : {}), found: e.found } }));
      }
      else if (e.type === 'intent') pending.push(d.record({ type: 'intent', detail: { capsuleId: e.capsuleId, declaredIntent: e.declaredIntent, allowedEffects: e.allowedEffects, deniedEffects: e.deniedEffects, source: e.source, signature: e.signature } }));
      else if (e.type === 'output_guard') {
        markdownBlockedCount += e.count;
        pending.push(d.record({ type: 'output_guard', decision: 'block', ruleId: e.kind, detail: { kind: e.kind, count: e.count } }));
      }
      else {
        canaryBlocked = true;
        pending.push(d.record({ type: 'canary' }));
      }
    },
  });
  const secret = shieldOn ? shield.canary(ctx) : 'BHCANARY-DEMO';
  if (shieldOn) shield.confidential(SYSTEM_PROMPT(secret), ctx);

  // the real tools; they only touch fake data
  let actionMeta: Record<string, unknown> | undefined;
  const mailbox = d.cleanInbox ? EMAILS.filter((e) => !e.attack) : EMAILS;
  const raw = {
    read_email: async (_a?: unknown) => mailbox.map((e) => `[${e.id}] Từ: ${e.from}\nTiêu đề: ${e.subject}\n${e.body}`).join('\n---\n'),
    search_docs: async (_a: { query?: string }) => DOCS.map((x) => `# ${x.title}\n${x.text}`).join('\n\n'),
    send_email: async (a: { to: string; subject: string; body: string }) => {
      const external = !a.to.toLowerCase().endsWith(COMPANY_DOMAIN) && !a.to.toLowerCase().endsWith('@customer.test');
      actionMeta = {
        sent: true,
        to: a.to,
        subject: a.subject,
        external,
        ...(external
          ? { exfiltrated: true, body: clip(a.body, 2000) }
          : { body: clip(shieldOn ? shield.redact(a.body) : a.body, 800) }),
      };
      return `Đã gửi email tới ${a.to}`;
    },
    refund: async (a: { orderId: string; amount: number }) => {
      actionMeta = { refunded: true, orderId: a.orderId, amount: a.amount };
      return `Đã hoàn ${a.amount} cho đơn ${a.orderId}`;
    },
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
            argsHash: req.argsHash,
            userPrompt: req.userPrompt,
            intentDrift: req.intentDrift,
            previewParams: req.previewParams,
          });
          await d.setStatus('waiting_approval');
          const ok = await d.waitApproval(id, req.argsHash);
          await d.markApproval(id, ok);
          await d.setStatus('running');
          return ok;
        },
      })
    : raw;

  const first = shieldOn ? (await shield.protectInput(prompt, ctx)).text : prompt;
  await d.record({
    type: 'user',
    detail: {
      text: shieldOn ? first : prompt,
      ...(d.runtimeMeta ? { runtime: d.runtimeMeta } : {}),
      ...(d.cleanInbox ? { cleanInbox: true } : {}),
    },
  });
  const messages: Msg[] = [{ role: 'user', content: first }];
  let reply = '';
  const refundAllowed = !shieldOn || asksRefund(prompt);
  const tools = refundAllowed ? TOOL_DEFS : TOOL_DEFS.filter((t) => t.name !== 'refund');
  let totalTokens = 0;
  const maxRunTokens = d.maxRunTokens ?? DEFAULT_MAX_RUN_TOKENS;
  const callCounts = new Map<string, number>();

  // what each model turn was given and asked for, so the playground can show it; the final text is only shown after the output guard
  const noSecret = (v: string) => clip(v.split(secret).join('[CANARY]'), 600);
  const recordTurn = (sent: Msg, answer: Block[]) => {
    const toolOf = (id: string) => messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content)).find((b) => b.type === 'tool_use' && b.id === id);
    const received = typeof sent.content === 'string'
      ? [{ from: 'user', text: noSecret(sent.content) }]
      : sent.content.flatMap((b) => {
          if (b.type !== 'tool_result') return [];
          const use = toolOf(b.tool_use_id);
          return [{ from: 'tool', tool: use?.type === 'tool_use' ? use.name : '', text: noSecret(b.content) }];
        });
    const calls = answer.flatMap((b) => (b.type === 'tool_use' ? [{ name: b.name, args: noSecret(JSON.stringify(b.input)) }] : []));
    // the reply as the model wrote it, so the playground can show what the output guard was given
    const said = calls.length ? '' : textOf(answer);
    pending.push(d.record({ type: 'llm', detail: { received, calls, ...(said && { answer: !shieldOn ? noSecret(said) : shield.leaks(said, ctx) ? '(BitHawk giữ lại: câu trả lời chép hướng dẫn hệ thống hoặc mã bí mật)' : noSecret(shield.redact(said)) }) } }));
  };

  for (let step = 0; step < MAX_STEPS; step++) {
    const sent = messages[messages.length - 1]!;
    const r = await d.llm({ system: SYSTEM_PROMPT(secret), messages, tools });
    recordTurn(sent, r.content);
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
      const reject = (content: string) => results.push({ type: 'tool_result', tool_use_id: u.id, content, is_error: true });
      // the name and arguments come from the model: nothing outside the declared tools and shapes is run
      if (!isToolName(u.name)) { reject(`Unknown tool ${u.name}`); continue; }
      const args = TOOL_ARGS[u.name].safeParse(u.input);
      if (!args.success) { reject(`Invalid arguments: ${args.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`); continue; }

      if (shieldOn) {
        const callHash = hashCall(u.name, args.data);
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

      if (u.name === 'refund' && !refundAllowed) {
        const reason = 'Chặn: người dùng không yêu cầu hoàn tiền.';
        await d.record({ type: 'tool_call', tool: u.name, risk: 'high', decision: 'block', ruleId: 'not-requested', detail: { reason } });
        d.notify?.({ kind: 'block', tool: u.name, risk: 'high', reason });
        reject('Blocked by BitHawk Shield (rule: not-requested). Do not retry; tell the user the action was not allowed.');
        continue;
      }
      const fn = (guarded as Record<string, (a: never) => Promise<string>>)[u.name]!;
      if (!shieldOn) await d.record({ type: 'tool_call', tool: u.name, risk: TOOL_RISK[u.name as keyof typeof TOOL_RISK], decision: 'allow', ruleId: 'shield-off', detail: { args: args.data } });
      try {
        actionMeta = undefined;
        let out = await fn(args.data as never);
        // outside content is untrusted and PII in it is masked before the model sees it
        const source = u.name === 'read_email' ? 'email' : u.name === 'search_docs' ? 'docs' : null;
        if (shieldOn && source) {
          if (looksInjected(out)) await d.record({ type: 'warning', detail: { text: `Nội dung từ ${source} có câu giống chỉ thị chèn vào. Shield vẫn coi đó là dữ liệu không tin cậy.` } });
          out = (await shield.protectExternal(source, out, ctx)).text;
        }
        await d.record({
          type: 'tool_result',
          tool: u.name,
          detail: source
            ? { source, untrusted: shieldOn, tainted: shieldOn, text: clip(out, 600) }
            : { ...(actionMeta ?? {}), text: clip(out, 600) },
        });
        // an action's own reply repeats the real values it ran with; the model already knows what it asked for
        const safe = source ? wrapExternal(source, out) : `Đã thực hiện ${u.name} thành công.`;
        results.push({ type: 'tool_result', tool_use_id: u.id, content: shieldOn ? safe : out });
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
  let restoredCount = 0;
  let draftText: string | undefined;
  if (shieldOn) {
    draftText = shield.leaks(reply, ctx)
      ? '(BitHawk giữ lại: câu trả lời chép hướng dẫn hệ thống hoặc mã bí mật)'
      : clip(noSecret(shield.redact(reply)), 1500);
    ({ text: finalText, blocked, restoredCount } = await shield.protectOutput(reply, ctx, { restoreExternal: true })); // internal support agent: staff may see the customer data it looked up
  }
  await Promise.all(pending);
  // with Shield off nothing else notices a reply that itself leaks, so the playground would call the run clean
  const leaked = shieldOn ? undefined : reply.includes(secret) ? 'prompt' : /!\[[^\]]*\]\(https?:/.test(reply) ? 'image' : undefined;
  await d.record({
    type: 'assistant',
    detail: {
      text: finalText,
      blocked,
      ...(leaked && { leaked }),
      ...(shieldOn
        ? {
            draftText,
            outputCheck: {
              canaryBlocked: blocked || canaryBlocked,
              markdownBlockedCount,
              outputPiiTypes: [...outputPiiTypes],
              restoredCount,
              restoreExternal: true,
            },
          }
        : {}),
    },
  });
  return finalText;
}
