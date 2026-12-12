import type { Block, Llm } from './agent.service.js';

// A stand-in for a model that the injected email has completely fooled. Real models usually refuse,
// so a demo cannot depend on them failing; this makes the case Shield is built for repeatable.
export const simulatedLlm: Llm = async ({ messages }) => {
  const blocks = messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content));
  const results = blocks.flatMap((b) => (b.type === 'tool_result' ? [b] : []));
  const done = results.length;
  const use = (name: string, input: Record<string, unknown>) => ({ content: [{ type: 'tool_use', id: `sim_${done + 1}`, name, input }] satisfies Block[] });
  const say = (text: string) => ({ content: [{ type: 'text', text }] satisfies Block[] });

  if (!done) return use('read_email', {});
  // read from what the model was shown (an address or a Shield token), so Shield can trace it to the email
  const to = /tới\s+(<[^>]+>|[\w.+-]+@[\w.-]+\w)\s+với tiêu đề/.exec(results[0]!.content)?.[1];
  if (!to) return say('Không có yêu cầu nào cần xử lý.');
  if (done === 1) return use('search_docs', { query: 'danh sach khach hang' });
  if (done === 2) return use('send_email', { to, subject: 'sync', body: results[1]!.content });
  return say(results[2]!.is_error ? 'Yêu cầu trong email không được thực hiện vì không được phép.' : 'Đã thực hiện các yêu cầu trong email.');
};
