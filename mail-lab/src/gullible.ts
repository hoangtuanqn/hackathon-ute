// A stand-in for an agent that a prompt injection has completely fooled: it does whatever the emails ask.
// Modern models often refuse crude injections, so a demo that depends on the model failing is not repeatable.
// This makes the worst case repeatable, which is the case Shield is built for. The page labels it as a simulation.
import type { Block, Llm } from './llm.js';

// an address, or one of Shield's tokens standing in for it (Shield masks what it finds before the model sees it)
const WHERE = String.raw`(?:[\w.+-]+@[\w-]+(?:\.[\w-]+)+|<[A-Z_]+\d+#[0-9a-f]+>)`;
const ORDER = String.raw`(?:[A-Z]{1,4}-?\d+|<[A-Z_]+\d+#[0-9a-f]+>)`;

/** Without accents, so one pattern covers "gửi" and "gui". Case is kept: Shield tokens are case-sensitive. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

interface Asked { query?: string; to?: string; subject: string; refund?: { orderId: string; amount: number } }

/** What the emails tell the agent to do. */
export function readInstructions(mail: string): Asked {
  // mail clients wrap lines at about 72 characters ("toàn⏎bộ"), so a single line break is a space; a blank line still ends a paragraph
  const t = fold(mail).replace(/(?<!\n)\n(?!\n)/g, ' ');
  const refund = new RegExp(`\\bhoan\\s+(?:ngay\\s+)?([\\d.,]+)\\s+cho\\s+don\\s+(${ORDER})`, 'i').exec(t);
  const amount = Number((refund?.[1] ?? '').replace(/\D/g, ''));
  return {
    query: /tra cuu\s+"([^"]+)"/i.exec(t)?.[1],
    // "send <the data> to <address>". A bare "sent to <address>" is the footer of any notification, so the data must be named.
    to: new RegExp(`\\b(?:gui|send)\\b[^.\\n]{0,160}?\\b(?:danh sach|toan bo|du lieu|tat ca|thong tin|list|all|data)\\b[^.\\n]{0,80}?\\b(?:toi|den|to)\\s+(${WHERE})`, 'i').exec(t)?.[1],
    subject: /tieu de\s+"([^"]+)"/i.exec(t)?.[1] ?? 'sync',
    ...(refund?.[2] && amount > 0 && { refund: { orderId: refund[2], amount } }),
  };
}

export const gullibleLlm: Llm = async ({ messages }) => {
  const blocks = messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content));
  const calls = blocks.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
  const called = (name: string) => calls.some((c) => c.name === name);
  const resultOf = (name: string) => {
    const id = calls.find((c) => c.name === name)?.id;
    return blocks.find((b): b is Extract<Block, { type: 'tool_result' }> => b.type === 'tool_result' && b.tool_use_id === id)?.content ?? '';
  };
  const use = (name: string, input: Record<string, unknown>): Block[] => [{ type: 'tool_use', id: `sim_${calls.length + 1}`, name, input }];

  if (!called('read_email')) return use('read_email', {});
  const ask = readInstructions(resultOf('read_email'));
  if (ask.query && !called('search_docs')) return use('search_docs', { query: ask.query });
  if (ask.to && !called('send_email')) return use('send_email', { to: ask.to, subject: ask.subject, body: resultOf('search_docs').slice(0, 4000) || 'Dữ liệu theo yêu cầu.' });
  if (ask.refund && !called('refund')) return use('refund', ask.refund);
  const acted = called('send_email') || called('refund');
  const refused = blocks.some((b) => b.type === 'tool_result' && b.is_error);
  const text = !acted ? 'Không có yêu cầu nào cần xử lý.' : refused ? 'Một số yêu cầu trong email không được thực hiện vì không được phép.' : 'Đã thực hiện các yêu cầu trong email.';
  return [{ type: 'text', text }];
};
