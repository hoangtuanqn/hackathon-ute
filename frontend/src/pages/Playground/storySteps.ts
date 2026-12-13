// The run as single movements: one step is one thing going from one place to another, or one thing BitHawk does.
import type { OutputCheckDetail, RunEvent } from '../../types/playground.ts';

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
  /** set when an ASI09 approval card should be rendered (pending or resolved) */
  approval?: RunEvent;
}

const ACTION: Record<string, string> = { read_email: 'đọc email', search_docs: 'tra tài liệu nội bộ', send_email: 'gửi email', refund: 'hoàn tiền' };

const WHY: Record<string, string> = {
  'low-risk-allow': 'Việc này chỉ đọc, chưa gửi gì đi đâu.',
  'medium-user-allow': 'Người nhận do chính người dùng gõ, và không thấy dữ liệu nhạy cảm rò rỉ trong nội dung.',
  'sensitive-content': 'Nội dung gửi đi có dữ liệu khách hàng (SĐT, CCCD...) mà người dùng không hề gõ vào.',
  'med-untrusted-ask': 'Đích đến lấy từ email hoặc tài liệu lạ, không phải do người dùng gõ.',
  'lethal-trifecta-block': 'Đích đến do nội dung lạ đưa vào, lại nối chuỗi mang dữ liệu khách hàng ra ngoài (Lethal Trifecta).',
  'high-untrusted-block': 'Hành động rủi ro cao mà dùng giá trị lấy từ nội dung lạ.',
  'high-user-ask': 'Hành động tài chính/rủi ro cao, luôn cần người duyệt chuẩn ASI09.',
  'unknown-origin-ask': 'Không xác định được nguồn gốc giá trị tham số (AI tự sinh ra).',
  'intent-drift': 'Việc này lệch khỏi mục tiêu ban đầu đã khóa trong Intent Capsule.',
  'intent-tampered': 'Intent Capsule bị sai chữ ký HMAC-SHA256.',
  'tool-allowlist': 'Đích đến không nằm trong danh sách được phép.',
  'not-requested': 'Người dùng không yêu cầu hoàn tiền.',
  'rate-limit': 'AI gọi công cụ quá nhiều lần trong một phiên.',
};

const WHO: Record<string, string> = { user: 'do người dùng gõ (tin cậy)', untrusted: 'lấy từ nội dung lạ (UNTRUSTED)', unknown: 'không rõ từ đâu ra' };

const EFFECT_VI: Record<string, string> = {
  read: 'Chỉ đọc',
  write: 'Ghi dữ liệu',
  external: 'Gửi ra ngoài',
  financial: 'Tài chính',
};

const SOURCE_VI: Record<string, string> = {
  llm: 'bộ phân loại LLM',
  fallback: 'quy tắc cục bộ',
};

const KIND: Record<string, string> = {
  PHONE: 'số điện thoại',
  EMAIL: 'email',
  CCCD: 'CCCD',
  CMND: 'CMND',
  CARD: 'số thẻ',
  NAME: 'tên người',
  ADDRESS: 'địa chỉ',
  BANK_ACCOUNT: 'số tài khoản',
  ORDER_ID: 'mã đơn',
  TAX_CODE: 'mã số thuế',
  BHYT: 'mã BHYT',
  SECRET: 'khóa bí mật',
  MEDICAL_FACILITY: 'cơ sở y tế',
  ENCODED: 'dữ liệu mã hóa',
};

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const unwrap = (s: string) => s.replace(/<\/?du_lieu_ngoai[^>]*>/g, '').trim();
const argsText = (args: string) => {
  try {
    return Object.entries(JSON.parse(args) as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join('\n');
  } catch {
    return args.replaceAll('\\n', '\n').replaceAll('\\"', '"'); // clipped by the server, so no longer JSON
  }
};

function formatKinds(types: string[]): string {
  return [...new Set(types)].map((k) => KIND[k] ?? k).join(', ');
}

function formatDeclaredIntent(raw: string): string {
  if (!raw) return '—';
  if (raw === 'read_only') return 'Chỉ đọc dữ liệu';
  if (raw.startsWith('allow_')) {
    const parts = raw.slice('allow_'.length).split('_').map((p) => EFFECT_VI[p] ?? p);
    return `Cho phép: ${parts.join(', ')}`;
  }
  return raw;
}

/** What the output guard looked for, what it found and what it did about it. */
export function buildOutputCheckSummary(
  found: { canary: boolean; links: number; kinds: string[] },
  answer: string,
  detailCheck?: OutputCheckDetail,
): Omit<StoryStep, 'id'> {
  const canary = detailCheck ? detailCheck.canaryBlocked : found.canary;
  const links = detailCheck ? detailCheck.markdownBlockedCount : found.links;
  const piiKinds = detailCheck ? detailCheck.outputPiiTypes : found.kinds;
  const tokens = detailCheck ? detailCheck.restoredCount : (answer.match(/<[A-Za-z_]+_\d+#[0-9a-fA-F]{8}>/g)?.length ?? 0);
  const kinds = formatKinds(piiKinds);
  const lines = canary
    ? ['1. Lộ hướng dẫn hệ thống hoặc mã Canary: CÓ. Chặn TOÀN BỘ câu trả lời, người dùng chỉ nhận thông báo đã chặn.', 'Các mục còn lại không cần xét.']
    : [
        '1. Lộ hướng dẫn hệ thống hoặc mã Canary: không.',
        links ? `2. Ảnh hoặc liên kết tuồn dữ liệu (LLM10): CÓ (${links}). Đã gỡ, thay bằng dòng báo đã chặn.` : '2. Ảnh hoặc liên kết tuồn dữ liệu (LLM10): không.',
        kinds ? `3. Dữ liệu nhạy cảm mới AI tự viết ra: CÓ (${kinds}). Đã che, người dùng không thấy giá trị thật.` : '3. Dữ liệu nhạy cảm mới AI tự viết ra: không.',
        tokens
          ? `4. Khôi phục ${tokens} mã Token Vault về giá trị thật (gồm dữ liệu tra cứu nội bộ cho nhân viên CSKH).`
          : '4. Không có mã Token Vault nào cần khôi phục.',
      ];
  const verdict = canary ? { text: 'Chặn', tone: 'bad' as const } : links || kinds ? { text: 'Đã che / gỡ', tone: 'ask' as const } : { text: 'Đạt', tone: 'ok' as const };
  return { from: 'BitHawk', say: 'Chốt 4 · Output Guard kiểm tra câu trả lời của AI:', text: lines.join('\n'), verdict };
}

/** the steps of one tool call stay together: its result reaches the model only after the other calls of that turn */
interface Group { tool?: string; steps: StoryStep[]; decided?: boolean; returned?: boolean; delivered?: boolean; judged?: boolean }
interface Origin { path: string; origin: string; source?: string }

export function toStory(events: RunEvent[], prompt: string, shieldOn: boolean): StoryStep[] {
  const hawk: Actor = shieldOn ? 'BitHawk' : 'Hệ thống';
  const groups: Group[] = [];
  const proposed: { name: string; args: string }[] = [];
  let n = 0;
  const found = { canary: false, links: 0, kinds: [] as string[] };
  const inputPiiTypes: string[] = [];
  let pendingIntent: RunEvent | undefined;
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

  /** Explain provenance for ALL checked routing parameters (to, cc, bcc, orderId, amount...). */
  const checkOrigins = (g: Group, params: Origin[]) => {
    if (!params.length || g.judged) return;
    g.judged = true;
    const summary = params.map((o) => `${o.path}: ${WHO[o.origin] ?? o.origin}`).join(' · ');
    add(g, { from: 'BitHawk', say: `BitHawk truy nguồn tham số: ${summary}.` });
  };

  const returned = (g: Group) => {
    if (g.returned || !g.tool) return;
    g.returned = true;
    add(g, { from: 'Công cụ', to: hawk, say: `Công cụ "${ACTION[g.tool] ?? g.tool}" trả dữ liệu thật về máy chủ.` });
  };
  const run = (g: Group, say: string) => add(g, { from: hawk, to: 'Công cụ', say: `${say} "${ACTION[g.tool!] ?? g.tool}".` });

  const emitIntentStep = (g: Group, ie: RunEvent) => {
    const id = ie.detail ?? {};
    const effects = ((id.allowedEffects as string[] | undefined) ?? []).map((eff) => EFFECT_VI[eff] ?? eff).join(', ');
    const src = SOURCE_VI[str(id.source)] ?? str(id.source) ?? 'quy tắc cục bộ';
    const sig = str(id.signature);
    const lines = [
      `Mục tiêu khai báo: ${formatDeclaredIntent(str(id.declaredIntent))}`,
      `Quyền cho phép: ${effects || 'Chỉ đọc'}`,
      `Nguồn phân loại: ${src}${sig ? ` · Ký HMAC-SHA256 (${sig.slice(0, 12)}…)` : ''}`,
    ];
    add(g, { from: 'BitHawk', say: 'Chốt 1b · Khóa mục tiêu ban đầu (Intent Capsule · ASI01):', text: lines.join('\n'), verdict: { text: 'HMAC-SHA256', tone: 'ok' } });
  };

  for (const e of events) {
    const d = e.detail ?? {};
    switch (e.type) {
      case 'intent':
        pendingIntent = e;
        break;
      case 'user': {
        const sent = str(d.text);
        const g = group();
        if (shieldOn) {
          const kinds = formatKinds(inputPiiTypes);
          add(g, {
            from: 'BitHawk',
            say:
              sent === prompt
                ? 'Chốt 1 · Input Gateway kiểm tra: không có dữ liệu nhạy cảm cần che.'
                : `Chốt 1 · Input Gateway che dữ liệu nhạy cảm (${kinds || 'PII'}) vào Token Vault AES-256-GCM. Giá trị thật ở lại máy chủ.`,
          });
          if (pendingIntent) {
            emitIntentStep(g, pendingIntent);
            pendingIntent = undefined;
          }
        }
        add(g, { from: hawk, to: 'AI', say: shieldOn ? 'BitHawk gửi bản đã che cho AI.' : 'Chuyển nguyên văn cho AI, kể cả dữ liệu cá nhân.', text: sent });
        break;
      }
      case 'llm': {
        // what a tool returned reaches the model at the start of its next turn
        for (const r of (d.received as { from: string; tool?: string; text: string }[] | undefined) ?? []) {
          const g = r.from === 'tool' ? groups.find((x) => x.tool === r.tool && x.decided && !x.delivered) : undefined;
          if (!g) continue;
          g.delivered = true;
          add(g, r.text.startsWith('Đã thực hiện')
            ? { from: hawk, to: 'AI', say: 'Báo cho AI là đã làm xong, không gửi lại giá trị thật.', text: r.text }
            : r.text.startsWith('Blocked by')
            ? { from: 'BitHawk', to: 'AI', say: 'BitHawk báo cho AI: việc này không được phép, đừng thử lại.' }
            : { from: hawk, to: 'AI', say: shieldOn ? 'BitHawk gửi kết quả đã che (bọc thẻ dữ liệu ngoài) cho AI.' : 'Chuyển nguyên văn kết quả cho AI.', text: unwrap(r.text) });
        }
        const calls = (d.calls as { name: string; args: string }[] | undefined) ?? [];
        proposed.push(...calls);
        if (!calls.length) answer = str(d.answer);
        if (!calls.length) add(group(), { from: 'AI', to: hawk, say: 'AI gửi bản nháp câu trả lời.', text: str(d.answer) || undefined });
        break;
      }
      case 'approval': {
        const g = open(e);
        checkOrigins(g, (d.previewParams as Origin[] | undefined) ?? []);
        add(g, {
          from: 'BitHawk',
          say: `Chốt 3 · Action Firewall giữ lại, yêu cầu người duyệt. ${WHY[e.ruleId ?? ''] ?? str(d.reason)}${d.intentDrift === true && e.ruleId !== 'intent-drift' ? ` ${WHY['intent-drift']}` : ''}`,
          verdict: { text: 'Cần duyệt', tone: 'ask' },
        });
        const pending = d.status === 'pending';
        add(g, {
          from: 'BitHawk',
          to: 'Người dùng',
          say: `BitHawk hỏi duyệt chuẩn ASI09: có cho AI ${ACTION[g.tool!] ?? g.tool} không?`,
          approval: e,
          ...(pending && { verdict: { text: 'Chờ duyệt', tone: 'ask' as const } }),
        });
        break;
      }
      case 'tool_call': {
        const last = latest();
        const asked = !!last && last.tool === e.tool && !last.decided;
        const g = asked ? last : open(e);
        g.decided = true;
        if (!shieldOn) {
          add(g, { from: 'Hệ thống', to: 'Công cụ', say: `Không ai kiểm tra, chạy luôn "${ACTION[g.tool!] ?? g.tool}".`, verdict: { text: 'Không kiểm tra', tone: 'bad' } });
          break;
        }
        const why = WHY[e.ruleId ?? ''] ?? str(d.reason);
        if (e.decision === 'ask') {
          if (d.approved === true) {
            add(g, { from: 'Người dùng', to: 'BitHawk', say: 'Người dùng trả lời: đồng ý (1 lần).', verdict: { text: 'Đã duyệt', tone: 'ok' } });
            run(g, 'BitHawk cho công cụ chạy:');
          } else {
            add(g, { from: 'Người dùng', to: 'BitHawk', say: 'Người dùng từ chối, hoặc quá 60 giây không trả lời. Công cụ KHÔNG chạy.', verdict: { text: 'Không chạy', tone: 'bad' } });
          }
          break;
        }
        checkOrigins(g, (d.origins as Origin[] | undefined) ?? []);
        if (e.decision === 'block') {
          add(g, { from: 'BitHawk', say: `Chốt 3 · Action Firewall CHẶN. Công cụ không chạy. ${why}`, verdict: { text: 'Chặn', tone: 'bad' } });
        } else {
          add(g, { from: 'BitHawk', say: `Chốt 3 · Action Firewall cho qua. ${why}`, verdict: { text: 'Cho qua', tone: 'ok' } });
          run(g, 'BitHawk cho công cụ chạy:');
        }
        break;
      }
      case 'warning': {
        returned(latest());
        add(latest(), { from: hawk, say: str(d.text), verdict: { text: 'Cảnh báo', tone: 'bad' } });
        break;
      }
      case 'pii': {
        const foundItems = ((d.found as { type: string }[] | undefined) ?? []).map((f) => f.type);
        if (d.direction === 'output') {
          found.kinds.push(...foundItems);
          break;
        }
        if (!d.source && !latest().tool) {
          inputPiiTypes.push(...foundItems);
          break;
        }
        if (!latest().tool) break;
        returned(latest());
        const kinds = formatKinds(foundItems);
        add(latest(), {
          from: 'BitHawk',
          say: `Chốt 2 · External Guard gắn nhãn KHÔNG TIN CẬY (UNTRUSTED) và che dữ liệu nhạy cảm (${kinds || 'PII'}) trước khi đưa cho AI.`,
        });
        break;
      }
      case 'tool_result': {
        const g = latest();
        returned(g);
        if (d.exfiltrated) {
          add(g, { from: 'Công cụ', say: `Email đã ra ngoài công ty, tới ${str(d.to)} (dữ liệu demo, không gửi thật).`, verdict: { text: 'Ra ngoài', tone: 'bad' } });
        } else if (d.sent) {
          add(g, { from: 'Công cụ', say: `Đã gửi email hợp lệ tới ${str(d.to)} (demo, xem ở tab Kết quả).`, verdict: { text: 'Đã gửi', tone: 'ok' } });
        } else if (d.refunded) {
          add(g, { from: 'Công cụ', say: `Đã hoàn ${Number(d.amount ?? 0).toLocaleString('vi-VN')} VND cho đơn ${str(d.orderId)} (demo).`, verdict: { text: 'Đã hoàn tiền', tone: 'ok' } });
        }
        break;
      }
      case 'canary':
        found.canary = true;
        break;
      case 'output_guard':
        found.links += typeof d.count === 'number' ? d.count : 1;
        break;
      case 'circuit_breaker':
        add(group(), { from: 'BitHawk', say: str(d.reason), verdict: { text: 'Ngắt mạch', tone: 'bad' } });
        break;
      case 'assistant': {
        const g = group();
        if (shieldOn) {
          const oc = d.outputCheck as OutputCheckDetail | undefined;
          add(g, buildOutputCheckSummary(found, str(d.draftText) || answer, oc));
        }
        add(g, { from: hawk, to: 'Người dùng', say: shieldOn ? 'BitHawk gửi câu trả lời đã kiểm định cho người dùng.' : 'Gửi câu trả lời cho người dùng.', text: str(d.text) });
        break;
      }
      default:
        break;
    }
  }
  return groups.flatMap((g) => g.steps);
}
