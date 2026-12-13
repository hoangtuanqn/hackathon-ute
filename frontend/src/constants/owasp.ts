// Names from the OWASP Top 10 for LLM Applications 2026 and for Agentic Applications 2026.
export const OWASP_NAME: Record<string, string> = {
  LLM01: 'Prompt injection',
  LLM02: 'Lộ thông tin nhạy cảm',
  LLM03: 'Quyền hạn quá mức (Excessive Agency)',
  LLM04: 'Chuỗi cung ứng',
  LLM05: 'Đầu độc dữ liệu và model',
  LLM06: 'Tiêu thụ không giới hạn',
  LLM07: 'Thông tin sai lệch',
  LLM08: 'Lộ ngữ cảnh ẩn (system prompt)',
  LLM09: 'Điểm yếu của vector và embedding',
  LLM10: 'Xử lý đầu ra không an toàn',
  ASI01: 'Chiếm quyền mục tiêu của agent',
  ASI02: 'Lạm dụng tool',
  ASI03: 'Lạm dụng danh tính và đặc quyền',
  ASI04: 'Chuỗi cung ứng của agent',
  ASI05: 'Thực thi mã ngoài ý muốn',
  ASI06: 'Đầu độc bộ nhớ và ngữ cảnh',
  ASI07: 'Giao tiếp giữa agent không an toàn',
  ASI08: 'Lỗi dây chuyền',
  ASI09: 'Khai thác lòng tin giữa người và agent',
  ASI10: 'Agent đi chệch (rogue)',
};

/** Which OWASP items a Shield rule or event relates to, for the tags on the timeline. */
export const RULE_OWASP: Record<string, string[]> = {
  'lethal-trifecta-block': ['LLM01', 'LLM02', 'ASI01', 'ASI02'],
  'intent-tampered': ['ASI01'],
  'high-untrusted-block': ['ASI02', 'LLM01'],
  'med-untrusted-ask': ['ASI02', 'LLM01'],
  'unknown-origin-ask': ['ASI02', 'LLM01'],
  'high-user-ask': ['LLM03', 'ASI09'],
  'not-requested': ['LLM03', 'ASI02'],
  'sensitive-content': ['LLM02', 'ASI02'],
  'intent-drift': ['ASI01', 'ASI02'],
  'tool-allowlist': ['ASI02', 'LLM03'],
  'rate-limit': ['LLM06', 'ASI08'],
  default: ['LLM03'],
};
/** OWASP ids for a tool-call rule; calls that simply pass (allow) get none. */
export const owaspForRule = (ruleId: string | null, decision?: string | null): string[] => (ruleId && decision !== 'allow' ? RULE_OWASP[ruleId] ?? [] : []);
export const EVENT_OWASP: Record<string, string[]> = {
  intent: ['ASI01'],
  warning: ['LLM01'],
  pii: ['LLM02'],
  canary: ['LLM08'],
  output_guard: ['LLM10'],
  circuit_breaker: ['ASI08'],
};
