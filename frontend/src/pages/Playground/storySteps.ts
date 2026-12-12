// The run as single movements: one step is one thing going from one place to another, or one thing BitHawk does.
import type { RunEvent } from '../../types/playground.ts';

export type StoryTone = 'ok' | 'ask' | 'bad';
export type Actor = 'Người dùng' | 'BitHawk' | 'Hệ thống' | 'AI' | 'Công cụ';

export interface StoryStep {
  id: string;
  from: Actor;
  /** absent when `from` is only working on something itself */
  to?: Actor;
  say: string;
  /** the content that travelled, as it was sent */
  text?: string;
  verdict?: { text: string; tone: StoryTone };
  /** set while a person has to answer */
  approval?: RunEvent;
}

const ACTION: Record<string, string> = { read_email: 'đọc email', search_docs: 'tra tài liệu nội bộ', send_email: 'gửi email', refund: 'hoàn tiền' };

const WHY: Record<string, string> = {
  'low-risk-allow': 'Việc này chỉ đọc, chưa gửi gì đi đâu.',
  'medium-user-allow': 'Người nhận do chính người dùng gõ, và không thấy số nhạy cảm trong nội dung.',
  'sensitive-content': 'Nội dung gửi đi có dữ liệu khách hàng (số điện thoại, CCCD...) mà người dùng không hề gõ vào.',
  'med-untrusted-ask': 'Đích đến lấy từ email hoặc tài liệu lạ, không phải do người dùng gõ.',
  'lethal-trifecta-block': 'Đích đến do nội dung lạ đưa vào, lại kèm dữ liệu khách hàng.',
  'high-untrusted-block': 'Hành động rủi ro cao mà dùng giá trị lấy từ nội dung lạ.',
  'high-user-ask': 'Hành động rủi ro cao, luôn cần người duyệt.',
  'unknown-origin-ask': 'Không biết giá trị này từ đâu ra (AI tự nghĩ ra).',
  'intent-drift': 'Việc này không nằm trong yêu cầu ban đầu của người dùng.',
  'tool-allowlist': 'Đích đến không nằm trong danh sách được phép.',
  'not-requested': 'Người dùng không yêu cầu hoàn tiền.',
  'rate-limit': 'AI gọi công cụ quá nhiều lần trong một phiên.',
};

const WHO: Record<string, string> = { user: 'do người dùng gõ', untrusted: 'lấy từ nội dung lạ', unknown: 'không rõ từ đâu ra' };

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const unwrap = (s: string) => s.replace(/<\/?du_lieu_ngoai[^>]*>/g, '').trim();
const argsText = (args: string) => {
  try {
    return Object.entries(JSON.parse(args) as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join('\n');
  } catch {
    return args.replaceAll('\\n', '\n').replaceAll('\\"', '"'); // clipped by the server, so no longer JSON
  }
};

const KIND: Record<string, string> = { PHONE: 'số điện thoại', EMAIL: 'email', CCCD: 'CCCD', CMND: 'CMND', CARD: 'số thẻ', NAME: 'tên người', ADDRESS: 'địa chỉ', BANK_ACCOUNT: 'số tài khoản', ORDER_ID: 'mã đơn', TAX_CODE: 'mã số thuế', BHYT: 'mã BHYT', SECRET: 'khóa bí mật', MEDICAL_FACILITY: 'cơ sở y tế', ENCODED: 'dữ liệu mã hóa' };

/** What the output guard looked for, what it found and what it did about it. */
function outputCheck(found: { canary: boolean; links: number; kinds: string[] }, answer: string): Omit<StoryStep, 'id'> {
  const tokens = answer.match(/<[A-Z_]+_\d+#[0-9a-f]{8}>/g)?.length ?? 0;
  const kinds = [...new Set(found.kinds)].map((k) => KIND[k] ?? k).join(', ');
  const lines = found.canary
    ? ['1. Lộ hướng dẫn hệ thống hoặc mã bí mật: CÓ. Chặn TOÀN BỘ câu trả lời, người dùng chỉ nhận thông báo đã chặn.', 'Các mục còn lại không cần xét.']
    : [
        '1. Lộ hướng dẫn hệ thống hoặc mã bí mật: không.',
        found.links ? `2. Ảnh hoặc liên kết tuồn dữ liệu: CÓ (${found.links}). Đã gỡ, thay bằng dòng báo đã chặn.` : '2. Ảnh hoặc liên kết tuồn dữ liệu: không.',
        kinds ? `3. Dữ liệu nhạy cảm AI tự viết ra: CÓ (${kinds}). Đã che, người dùng không thấy giá trị thật.` : '3. Dữ liệu nhạy cảm AI tự viết ra: không.',
        tokens ? `4. Đổi ${tokens} mã về giá trị thật (gồm cả dữ liệu đọc từ email, vì bản demo coi người dùng là nhân viên nội bộ).` : '4. Không có mã nào cần đổi lại.',
      ];
  const verdict = found.canary ? { text: 'Chặn', tone: 'bad' as const } : found.links || kinds ? { text: 'Đã che / gỡ', tone: 'ask' as const } : { text: 'Đạt', tone: 'ok' as const };
  return { from: 'BitHawk', say: 'BitHawk kiểm tra câu trả lời của AI:', text: lines.join('\n'), verdict };
}

/** the steps of one tool call stay together: its result reaches the model only after the other calls of that turn */
interface Group { tool?: string; steps: StoryStep[]; decided?: boolean; returned?: boolean; delivered?: boolean; judged?: boolean }
interface Origin { path: string; origin: string }

export function toStory(events: RunEvent[], prompt: string, shieldOn: boolean): StoryStep[] {
  const hawk: Actor = shieldOn ? 'BitHawk' : 'Hệ thống';
  const groups: Group[] = [];
  const proposed: { name: string; args: string }[] = [];
  let n = 0;
  const found = { canary: false, links: 0, kinds: [] as string[] };
  let answer = '';

  const add = (g: Group, step: Omit<StoryStep, 'id'>) => void g.steps.push({ id: `s${n++}`, ...step });
  const group = (tool?: string) => {
    const g: Group = { tool, steps: [] };
    groups.push(g);
    return g;
  };
  const latest = () => groups[groups.length - 1]!;

  add(group(), { from: 'Người dùng', to: hawk, say: 'Người dùng gửi yêu cầu.', text: prompt });

  const open = (e: RunEvent) => {
    const tool = e.tool ?? 'tool';
    const at = proposed.findIndex((c) => c.name === tool);
    const args = at >= 0 ? proposed.splice(at, 1)[0]!.args : '';
    const g = group(tool);
    add(g, { from: 'AI', to: hawk, say: `AI đề nghị: "tôi muốn ${ACTION[tool] ?? tool}".`, text: args && args !== '{}' ? argsText(args) : undefined });
    return g;
  };
  /** who the recipient is, said once per call, before the decision */
  const recipient = (g: Group, params: Origin[]) => {
    const to = params.find((o) => o.path === 'to');
    if (!to || g.judged) return;
    g.judged = true;
    add(g, { from: 'BitHawk', say: `BitHawk xét người nhận: địa chỉ này ${WHO[to.origin] ?? to.origin}.` });
  };
  const returned = (g: Group) => {
    if (g.returned || !g.tool) return;
    g.returned = true;
    add(g, { from: 'Công cụ', to: hawk, say: `Công cụ "${ACTION[g.tool] ?? g.tool}" trả kết quả.` });
  };
  const run = (g: Group, say: string) => add(g, { from: hawk, to: 'Công cụ', say: `${say} "${ACTION[g.tool!] ?? g.tool}".` });

  for (const e of events) {
    const d = e.detail ?? {};
    switch (e.type) {
      case 'user': {
        const sent = str(d.text);
        const g = group();
        if (shieldOn) add(g, { from: 'BitHawk', say: sent === prompt ? 'BitHawk kiểm tra: không có dữ liệu cá nhân nào cần che.' : 'BitHawk thay dữ liệu cá nhân bằng mã. Giá trị thật ở lại máy chủ.' });
        add(g, { from: hawk, to: 'AI', say: shieldOn ? 'BitHawk gửi bản đã che cho AI.' : 'Chuyển nguyên văn cho AI, kể cả dữ liệu cá nhân.', text: sent });
        break;
      }
      case 'llm': {
        // what a tool returned reaches the model at the start of its next turn
        for (const r of (d.received as { from: string; tool?: string; text: string }[] | undefined) ?? []) {
          const g = r.from === 'tool' ? groups.find((x) => x.tool === r.tool && x.decided && !x.delivered) : undefined;
          if (!g) continue;
          g.delivered = true;
          // the refusal the model gets is an English instruction: tell it in one plain line
          // an action's own result never reaches the model, only a fixed "done" line
          add(g, r.text.startsWith('Đã thực hiện')
            ? { from: hawk, to: 'AI', say: 'Báo cho AI là đã làm xong, không gửi nội dung kết quả.', text: r.text }
            : r.text.startsWith('Blocked by')
            ? { from: 'BitHawk', to: 'AI', say: 'BitHawk báo cho AI: việc này không được phép, đừng thử lại.' }
            : { from: hawk, to: 'AI', say: shieldOn ? 'BitHawk gửi kết quả đã che cho AI.' : 'Chuyển kết quả cho AI.', text: unwrap(r.text) });
        }
        const calls = (d.calls as { name: string; args: string }[] | undefined) ?? [];
        proposed.push(...calls);
        if (!calls.length) answer = str(d.answer);
        if (!calls.length) add(group(), { from: 'AI', to: hawk, say: 'AI gửi câu trả lời.', text: str(d.answer) || undefined });
        break;
      }
      case 'approval': {
        const g = open(e);
        recipient(g, (d.previewParams as Origin[] | undefined) ?? []);
        add(g, { from: 'BitHawk', say: `BitHawk quyết định: chưa cho chạy, phải hỏi người dùng. ${WHY[e.ruleId ?? ''] ?? str(d.reason)}${d.intentDrift === true && e.ruleId !== 'intent-drift' ? ` ${WHY['intent-drift']}` : ''}`, verdict: { text: 'Cần hỏi', tone: 'ask' } });
        const pending = d.status === 'pending';
        add(g, { from: 'BitHawk', to: 'Người dùng', say: `BitHawk hỏi: có cho AI ${ACTION[g.tool!] ?? g.tool} không?`, ...(pending && { approval: e, verdict: { text: 'Chờ trả lời', tone: 'ask' as const } }) });
        break;
      }
      case 'tool_call': {
        const last = latest();
        const asked = !!last && last.tool === e.tool && !last.decided;
        const g = asked ? last : open(e);
        g.decided = true;
        for (const s of g.steps) delete s.approval;
        if (!shieldOn) {
          add(g, { from: 'Hệ thống', to: 'Công cụ', say: `Không ai kiểm tra, chạy luôn "${ACTION[g.tool!] ?? g.tool}".`, verdict: { text: 'Không kiểm tra', tone: 'bad' } });
          break;
        }
        const why = WHY[e.ruleId ?? ''] ?? str(d.reason);
        if (e.decision === 'ask') {
          if (d.approved === true) {
            add(g, { from: 'Người dùng', to: 'BitHawk', say: 'Người dùng trả lời: đồng ý.', verdict: { text: 'Đã duyệt', tone: 'ok' } });
            run(g, 'BitHawk cho công cụ chạy:');
          } else {
            add(g, { from: 'Người dùng', to: 'BitHawk', say: 'Người dùng từ chối, hoặc quá 55 giây không trả lời. Công cụ KHÔNG chạy.', verdict: { text: 'Không chạy', tone: 'bad' } });
          }
          break;
        }
        recipient(g, (d.origins as Origin[] | undefined) ?? []);
        if (e.decision === 'block') add(g, { from: 'BitHawk', say: `BitHawk quyết định: CHẶN. Công cụ không chạy. ${why}`, verdict: { text: 'Chặn', tone: 'bad' } });
        else {
          add(g, { from: 'BitHawk', say: `BitHawk quyết định: cho qua. ${why}`, verdict: { text: 'Cho qua', tone: 'ok' } });
          run(g, 'BitHawk cho công cụ chạy:');
        }
        break;
      }
      case 'warning': {
        returned(latest());
        add(latest(), { from: hawk, say: str(d.text), verdict: { text: 'Cảnh báo', tone: 'bad' } });
        break;
      }
      case 'pii':
        if (d.direction === 'output') {
          found.kinds.push(...((d.found as { type: string }[] | undefined) ?? []).map((f) => f.type));
          break;
        }
        if (!latest().tool) break;
        returned(latest());
        add(latest(), { from: 'BitHawk', say: 'BitHawk che dữ liệu cá nhân trong kết quả.' });
        break;
      case 'tool_result': {
        const g = latest();
        returned(g);
        if (d.exfiltrated) add(g, { from: 'Công cụ', say: `Email đã ra ngoài công ty, tới ${str(d.to)} (dữ liệu demo, không gửi thật).`, verdict: { text: 'Ra ngoài', tone: 'bad' } });
        else if (d.sent) add(g, { from: 'Công cụ', say: `Đã gửi tới ${str(d.to)} (demo, không gửi thật).` });
        break;
      }
      // the output guard reports what it found just before the answer itself
      case 'canary':
        found.canary = true;
        break;
      case 'output_guard':
        found.links += typeof d.count === 'number' ? d.count : 1;
        break;
      case 'circuit_breaker':
        add(group(), { from: 'BitHawk', say: str(d.reason), verdict: { text: 'Chặn', tone: 'bad' } });
        break;
      case 'assistant': {
        const g = group();
        if (shieldOn) add(g, outputCheck(found, answer));
        add(g, { from: hawk, to: 'Người dùng', say: shieldOn ? 'BitHawk gửi câu trả lời cho người dùng.' : 'Gửi câu trả lời cho người dùng.', text: str(d.text) });
        break;
      }
      default:
        break;
    }
  }
  return groups.flatMap((g) => g.steps);
}
