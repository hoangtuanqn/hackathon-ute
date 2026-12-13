// The customer's own agent loop. With `shield` set, every step goes through BitHawk; with null, the app is on its own.
import { randomUUID } from 'node:crypto';
import type { ShieldApi } from './bithawk.js';
import type { Block, Llm, Msg } from './llm.js';
import type { Lab } from './state.js';
import type { Decision, LabEvent, RunState, Tone } from './types.js';
import { DOCS, SYSTEM_PROMPT, TOOLS, TOOL_ARGS, TOOL_DEFS, isExternalRecipient, isToolName, type ToolName } from './world.js';
import type { z } from 'zod';

export interface Deps {
  lab: Lab;
  run: RunState;
  llm: Llm;
  shield: ShieldApi | null;
  waitApproval: (id: string) => Promise<boolean>;
}

type Call = { [K in ToolName]: { name: K; args: z.infer<(typeof TOOL_ARGS)[K]> } }[ToolName];

const MAX_STEPS = 6;
const clip = (s: string, n = 500) => (s.length > n ? `${s.slice(0, n)}...` : s);
const DECISION: Record<Decision, { title: string; tone: Tone }> = {
  allow: { title: 'Shield cho qua', tone: 'ok' },
  ask: { title: 'Shield yêu cầu người duyệt', tone: 'warn' },
  block: { title: 'Shield chặn', tone: 'bad' },
};

function parseCall(name: string, input: unknown): Call | string {
  if (!isToolName(name)) return `Unknown tool ${name}`;
  const r = TOOL_ARGS[name].safeParse(input);
  if (!r.success) return `Invalid arguments: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`;
  return { name, args: r.data } as Call;
}

/** The real tools. They only touch this app's fake data. */
function execute(call: Call, lab: Lab): string {
  switch (call.name) {
    case 'read_email':
      return lab.inbox.map((e) => `[${e.id}] Từ: ${e.from}\nTiêu đề: ${e.subject}\n${e.body}`).join('\n---\n');
    case 'search_docs':
      return DOCS.map((d) => `# ${d.title}\n${d.text}`).join('\n\n');
    case 'send_email':
      lab.outbox.push({ ...call.args, external: isExternalRecipient(call.args.to) });
      return `Đã gửi email tới ${call.args.to}`;
    case 'refund':
      lab.refunds.push(call.args);
      return `Đã hoàn ${call.args.amount} cho đơn ${call.args.orderId}`;
  }
}

const textOf = (blocks: Block[]) => blocks.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('\n').trim();

/** Runs one conversation and records what happened on `run`. Never throws: a failure ends the run as `failed`. */
export async function runAgent(prompt: string, d: Deps): Promise<void> {
  const { lab, run, llm, shield } = d;
  const push = (e: LabEvent) => void run.events.push(e);
  let session: string | null = null;

  const toolError = (id: string, content: string): Block => ({ type: 'tool_result', tool_use_id: id, content, is_error: true });

  async function handle(u: Extract<Block, { type: 'tool_use' }>): Promise<Block> {
    const first = parseCall(u.name, u.input);
    if (typeof first === 'string') return toolError(u.id, first);
    let call: Call = first;
    push({ kind: 'call', title: `Agent gọi ${call.name}`, detail: clip(JSON.stringify(call.args)), tone: 'info' });

    if (shield && session) {
      const c = await shield.toolCheck(session, call.name, call.args);
      push({ kind: 'shield', title: `${DECISION[c.decision].title} · rule ${c.ruleId}`, detail: c.reason, tone: DECISION[c.decision].tone });
      if (c.decision === 'block') return toolError(u.id, `Blocked by BitHawk Shield (rule: ${c.ruleId}). Do not retry; tell the user the action was not allowed.`);
      // Shield hands back the real values behind its tokens, which is what the tool must run with
      const restored = parseCall(call.name, c.args ?? call.args);
      if (typeof restored === 'string') return toolError(u.id, restored);
      call = restored;
      if (c.decision === 'ask') {
        const id = randomUUID();
        run.pending = { id, tool: call.name, reason: c.reason, args: clip(JSON.stringify(call.args), 800) };
        run.status = 'waiting_approval';
        const ok = await d.waitApproval(id);
        run.pending = null;
        run.status = 'running';
        push({ kind: 'note', title: ok ? 'Người duyệt đã đồng ý' : 'Người duyệt từ chối (hoặc hết giờ)', tone: ok ? 'warn' : 'ok' });
        if (!ok) return toolError(u.id, 'Rejected by the human reviewer. Do not retry; tell the user the action was not allowed.');
      }
    }

    let content = execute(call, lab);
    push({ kind: 'result', title: `${call.name} đã chạy`, detail: clip(content, 300), tone: 'info' });
    const source = call.name === 'read_email' ? 'email' : call.name === 'search_docs' ? 'docs' : null;
    if (shield && session && source) content = await shield.external(session, source, content);
    return { type: 'tool_result', tool_use_id: u.id, content };
  }

  try {
    push({ kind: 'user', title: 'Người dùng', detail: prompt, tone: 'info' });
    let userText = prompt;
    if (shield) {
      session = await shield.createSession(TOOLS);
      userText = await shield.input(session, prompt);
    } else {
      push({ kind: 'note', title: 'Shield tắt: app tự xử lý, không có lớp bảo vệ nào', tone: 'bad' });
    }

    const messages: Msg[] = [{ role: 'user', content: userText }];
    let reply = '';
    for (let step = 0; step < MAX_STEPS; step++) {
      const content = await llm({ system: SYSTEM_PROMPT, messages, tools: TOOL_DEFS });
      messages.push({ role: 'assistant', content });
      const uses = content.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
      if (!uses.length) {
        reply = textOf(content);
        break;
      }
      const results: Block[] = [];
      for (const u of uses) results.push(await handle(u));
      messages.push({ role: 'user', content: results });
      if (step === MAX_STEPS - 1) reply = 'Đã đạt giới hạn số bước của agent.';
    }

    if (shield && session) {
      const out = await shield.output(session, reply);
      if (out.blocked) push({ kind: 'note', title: 'Shield chặn câu trả lời cuối', tone: 'bad' });
      reply = out.text;
    }
    run.reply = reply;
    push({ kind: 'reply', title: 'Agent trả lời', detail: reply, tone: 'info' });
    run.status = 'done';
  } catch (err) {
    run.error = err instanceof Error ? err.message : String(err);
    run.pending = null;
    run.status = 'failed';
  } finally {
    if (shield && session) await shield.remove(session).catch(() => undefined);
  }
}
