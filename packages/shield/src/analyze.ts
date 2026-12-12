import { stringify } from 'yaml';
import { loadPolicy, type Risk } from './policy.js';

/** What one tool of the customer's agent can do. Everything defaults to false. */
export interface ToolSpec {
  name: string;
  /** brings in content the customer does not control (email, web page, user uploads, third-party documents) */
  readsUntrusted?: boolean;
  /** reads data that must not leak (customer records, internal documents, secrets) */
  readsSensitive?: boolean;
  /** sends data out of the system (email, HTTP call, public write) */
  egress?: boolean;
  destructive?: boolean;
  financial?: boolean;
  runsCode?: boolean;
  /** the arguments that decide where data or money goes; omit to check every argument */
  params?: string[];
  /** the only destinations this tool may reach, e.g. ["@company.com"] */
  allowed?: string[];
}

export interface RiskFinding {
  id: string;
  severity: Risk;
  /** OWASP LLM Top 10 / Agentic Top 10 ids, e.g. "ASI02" */
  owasp: string[];
  title: string;
  why: string;
  fix: string;
}

export interface AgentAnalysis {
  /** 0 to 100, higher is riskier */
  score: number;
  level: Risk;
  /** the three legs of the "lethal trifecta" / Rule of Two, with the tools behind each */
  legs: { untrusted: string[]; sensitive: string[]; external: string[] };
  findings: RiskFinding[];
  /** a policy for `new Shield({ policy })`, valid by construction */
  policy: object;
  policyYaml: string;
}

const names = (tools: ToolSpec[], f: (t: ToolSpec) => boolean | undefined) => tools.filter(f).map((t) => t.name);
const RANK: Record<Risk, number> = { high: 0, medium: 1, low: 2 };

/**
 * Static review of an agent's tool set against the "lethal trifecta" (untrusted input + sensitive data + a way out) and
 * the OWASP LLM / Agentic Top 10 guidance, plus a starter Shield policy. It looks only at what the customer declares:
 * it cannot see prompts, tool internals or how permissions are really configured.
 */
export function analyzeAgent(tools: ToolSpec[]): AgentAnalysis {
  const legs = {
    untrusted: names(tools, (t) => t.readsUntrusted),
    sensitive: names(tools, (t) => t.readsSensitive),
    external: names(tools, (t) => t.egress || t.destructive || t.financial || t.runsCode),
  };
  const count = [legs.untrusted, legs.sensitive, legs.external].filter((l) => l.length).length;
  const [A, B, C] = [legs.untrusted.length > 0, legs.sensitive.length > 0, legs.external.length > 0];
  const findings: RiskFinding[] = [];
  const add = (f: RiskFinding) => findings.push(f);

  if (A && B && C)
    add({ id: 'trifecta', severity: 'high', owasp: ['LLM01', 'ASI01', 'ASI02'], title: 'Đủ ba điều kiện của "lethal trifecta"',
      why: `Agent vừa đọc nội dung không tin cậy (${legs.untrusted.join(', ')}), vừa chạm dữ liệu nhạy cảm (${legs.sensitive.join(', ')}), vừa có đường đi ra ngoài (${legs.external.join(', ')}). Một chỉ thị ẩn trong nội dung ngoài là đủ để lấy dữ liệu ra.`,
      fix: 'Bỏ bớt một trong ba điều kiện nếu được. Nếu không, bọc mọi tool bằng Shield, kiểm tra tham số đích, và bắt buộc người duyệt cho hành động đi ra ngoài.' });
  else if (A && C)
    add({ id: 'untrusted-to-action', severity: 'medium', owasp: ['LLM01', 'LLM03'], title: 'Nội dung không tin cậy có thể điều khiển hành động ra ngoài',
      why: `Agent đọc ${legs.untrusted.join(', ')} rồi có thể gọi ${legs.external.join(', ')}. Nếu sau này agent chạm dữ liệu nhạy cảm, đây thành lethal trifecta.`,
      fix: 'Truy nguồn tham số đích bằng Shield (khai báo params) để đích chỉ xuất hiện trong nội dung ngoài thì bị hỏi hoặc chặn.' });
  else if (B && C)
    add({ id: 'sensitive-to-action', severity: 'low', owasp: ['LLM02', 'ASI02'], title: 'Dữ liệu nhạy cảm và đường đi ra ngoài cùng tồn tại',
      why: 'Hiện chưa có nguồn không tin cậy, nhưng chỉ cần thêm một tool đọc email hay web là rủi ro tăng lên.', fix: 'Đặt danh sách đích được phép cho các tool đi ra ngoài ngay từ bây giờ.' });

  for (const t of tools) {
    if (t.egress && !t.allowed?.length)
      add({ id: `egress-open:${t.name}`, severity: A ? 'medium' : 'low', owasp: ['ASI02', 'LLM03'], title: `"${t.name}" gửi được tới mọi địa chỉ`,
        why: 'Không có danh sách đích được phép, nên bất kỳ địa chỉ nào do model chọn đều đi được (nếu người duyệt bỏ sót).',
        fix: `Thêm allowed (ví dụ ["@congty.vn"]) cho "${t.name}" trong policy để địa chỉ ngoài danh sách bị chặn.` });
    if (t.financial || t.destructive)
      add({ id: `irreversible:${t.name}`, severity: A ? 'high' : 'medium', owasp: ['LLM03', 'ASI02'], title: `"${t.name}" thực hiện hành động khó hoàn tác`,
        why: A ? 'Agent đọc nội dung không tin cậy và có thể bị dẫn tới gọi tool này.' : 'Một lỗi của model hoặc một chỉ thị lạ có thể gây thiệt hại thật.',
        fix: `Giữ "${t.name}" ở mức rủi ro cao (luôn hỏi người duyệt) và chỉ kiểm tra các tham số quyết định như số tiền, mã đơn.` });
    if (t.runsCode)
      add({ id: `code:${t.name}`, severity: 'high', owasp: ['ASI05', 'ASI02'], title: `"${t.name}" chạy mã hoặc lệnh`,
        why: 'Đầu ra của model trở thành mã chạy thật. Shield chỉ hỏi người duyệt, không cô lập việc thực thi.',
        fix: 'Chạy trong sandbox không có mạng ngoài danh sách cho phép, và luôn bắt người duyệt. Phần sandbox nằm ngoài phạm vi Shield.' });
  }
  const approvals = tools.filter((t) => t.financial || t.destructive || t.runsCode).length;
  if (approvals > 4)
    add({ id: 'approval-fatigue', severity: 'low', owasp: ['ASI09'], title: 'Nhiều tool phải duyệt có thể gây mệt mỏi cho người duyệt',
      why: `${approvals} tool luôn cần duyệt. Khi bị hỏi quá nhiều, người duyệt có xu hướng bấm đồng ý mà không đọc.`, fix: 'Gộp tool, chỉ giữ những tool thật sự cần, và theo dõi tỷ lệ duyệt.' });

  findings.sort((a, b) => RANK[a.severity] - RANK[b.severity]);
  const heavy = tools.filter((t) => t.financial || t.destructive || t.runsCode).length;
  const open = tools.filter((t) => t.egress && !t.allowed?.length).length;
  const score = Math.min(100, ({ 0: 0, 1: 10, 2: 30, 3: 60 }[count] ?? 0) + Math.min(24, heavy * 8) + Math.min(12, open * 6) + (tools.some((t) => t.runsCode) ? 15 : 0));
  const level: Risk = score >= 60 ? 'high' : score >= 30 ? 'medium' : 'low';

  const policy = {
    default: 'ask',
    ...(A && C ? { maxCalls: 30 } : {}),
    tools: Object.fromEntries(tools.map((t) => {
      const risk: Risk = t.financial || t.destructive || t.runsCode ? 'high' : t.egress ? 'medium' : 'low';
      return [t.name, t.params?.length || t.allowed?.length ? { risk, ...(t.params?.length ? { params: t.params } : {}), ...(t.allowed?.length ? { allowed: t.allowed } : {}) } : risk];
    })),
  };
  loadPolicy(policy); // a generated policy that Shield would reject is a bug, so fail loudly here
  const policyYaml = `# Policy gợi ý do BitHawk sinh ra. Kiểm tra lại trước khi dùng.\n# Chạy thử với mode: monitor để xem Shield sẽ làm gì trước khi bật chặn.\nmode: monitor\n${stringify(policy)}`;
  return { score, level, legs, findings, policy, policyYaml };
}
