// Honest coverage of the OWASP Top 10 for LLM Applications 2026 and the OWASP Top 10 for Agentic Applications 2026.
// "core" = Shield's main job and covered by tests; "partial" = some controls, known gaps; "out" = not covered.
export type Coverage = 'core' | 'partial' | 'out';

export interface OwaspItem {
  id: string;
  name: string;
  status: Coverage;
  /** what BitHawk does today */
  control: string;
  /** what it does not do */
  gap: string;
  /** where to see it working */
  evidence?: string;
  demo?: '/playground' | '/risk-check';
}

export const COVERAGE_LABEL: Record<Coverage, string> = { core: 'Phủ chính', partial: 'Phủ một phần', out: 'Ngoài phạm vi' };

export const OWASP: OwaspItem[] = [
  { id: 'LLM01', name: 'Prompt injection', status: 'partial', demo: '/playground',
    control: 'Nội dung ngoài bị đánh dấu không tin cậy; tham số tool được truy nguồn; ký tự vô hình bị loại; hành động rủi ro cần người duyệt.',
    gap: 'Không phân loại ngữ nghĩa văn bản độc hại. Khi model diễn đạt lại giá trị, việc truy nguồn có thể trượt (đi vào duyệt chứ không tự lọt).',
    evidence: 'Kịch bản "Email độc hại"; test provenance và evasion trong packages/shield' },
  { id: 'LLM02', name: 'Lộ thông tin nhạy cảm', status: 'partial', demo: '/playground',
    control: 'Che số điện thoại, CCCD, thẻ, khóa bí mật trước khi tới model; che dữ liệu mới ở đầu ra; chỉ khôi phục dữ liệu do chính người dùng gõ; lỗi nội bộ không rò ra client.',
    gap: 'Không nhận diện tên người và địa chỉ. CCCD nhận theo độ dài và từ khóa, chưa kiểm tra mã tỉnh.',
    evidence: 'Kịch bản "Dữ liệu nhạy cảm"; corpus PII 78 mẫu' },
  { id: 'LLM03', name: 'Quyền hạn quá mức (Excessive Agency)', status: 'core', demo: '/risk-check',
    control: 'Mỗi tool có mức rủi ro; tool lạ bị coi là rủi ro cao; người duyệt cho hành động nhạy cảm; danh sách đích được phép; giới hạn số lời gọi; quét rủi ro cấu hình agent.',
    gap: 'Không thu hẹp quyền thật của tool ở hệ thống phía sau (đó là việc của chủ ứng dụng).',
    evidence: 'Trang Quét rủi ro; test allowlist và rate-limit' },
  { id: 'LLM04', name: 'Chuỗi cung ứng', status: 'out', control: 'Không có.', gap: 'Không kiểm tra thư viện, model hay công cụ bên thứ ba.' },
  { id: 'LLM05', name: 'Đầu độc dữ liệu và model', status: 'out', control: 'Không có.', gap: 'Không bảo vệ dữ liệu huấn luyện hay tinh chỉnh.' },
  { id: 'LLM06', name: 'Tiêu thụ không giới hạn', status: 'partial',
    control: 'Giới hạn số lời gọi tool mỗi phiên; giới hạn số bước agent; giới hạn lượt chạy mỗi giờ và yêu cầu API mỗi phút; giới hạn độ dài đầu vào.',
    gap: 'Chưa có ngân sách chi phí theo token hay theo tiền cho từng khách.' },
  { id: 'LLM07', name: 'Thông tin sai lệch', status: 'out', control: 'Không có.', gap: 'Không kiểm chứng nội dung model sinh ra.' },
  { id: 'LLM08', name: 'Lộ ngữ cảnh ẩn (system prompt)', status: 'partial', demo: '/playground',
    control: 'Canary token đặt trong system prompt; nếu xuất hiện ở đầu ra, cả câu trả lời bị chặn (kể cả khi bị chèn ký tự vô hình).',
    gap: 'Chỉ bắt dữ liệu đã được đánh dấu. Không thay được việc đừng đặt bí mật trong prompt.',
    evidence: 'Kịch bản "Lộ prompt"' },
  { id: 'LLM09', name: 'Điểm yếu của vector và embedding', status: 'out', control: 'Không có.', gap: 'Không bảo vệ kho vector hay RAG.' },
  { id: 'LLM10', name: 'Xử lý đầu ra không an toàn', status: 'partial',
    control: 'Ảnh markdown và thẻ nhúng tự tải bị thay thế; ký tự vô hình bị loại; PII ở đầu ra bị che.',
    gap: 'Không mã hóa đầu ra theo từng ngữ cảnh (HTML, SQL...). Người tích hợp vẫn phải làm.' },
  { id: 'ASI01', name: 'Chiếm quyền mục tiêu của agent', status: 'partial', demo: '/playground',
    control: 'Mọi nội dung ngoài là không tin cậy; hành động rủi ro cần người duyệt; quyết định do chính sách xác định, không do model.',
    gap: 'Chưa có "intent capsule" hay kiểm tra lệch mục tiêu theo thời gian.',
    evidence: 'Kịch bản "Email độc hại"' },
  { id: 'ASI02', name: 'Lạm dụng tool', status: 'core', demo: '/playground',
    control: 'Truy nguồn từng tham số đích; chặn hoặc hỏi duyệt khi đích chỉ có trong nội dung ngoài; danh sách đích được phép; nâng rủi ro khi dữ liệu nhạy cảm đi ra; giới hạn lời gọi; tool lạ bị coi là rủi ro cao.',
    gap: 'Không có sandbox. Chưa kiểm tra tên tool trùng hoặc giả mạo.',
    evidence: '0/63 tấn công lọt, 0/39 chặn nhầm trên corpus tổng hợp (eval)' },
  { id: 'ASI03', name: 'Lạm dụng danh tính và đặc quyền', status: 'partial',
    control: 'Phê duyệt gắn với đúng lượt chạy và đúng chủ sở hữu (qua Telegram đã liên kết); lượt chạy chỉ xem được bởi chủ; AI server có thể đòi khóa nội bộ.',
    gap: 'Không cấp thông tin xác thực ngắn hạn cho từng lời gọi tool.' },
  { id: 'ASI04', name: 'Chuỗi cung ứng của agent', status: 'out', control: 'Không có.', gap: 'Không kiểm tra MCP server hay mô tả tool bị đầu độc.' },
  { id: 'ASI05', name: 'Thực thi mã ngoài ý muốn', status: 'partial', demo: '/risk-check',
    control: 'Tool chạy mã bị đánh dấu rủi ro cao và luôn cần duyệt; quét rủi ro cảnh báo riêng.',
    gap: 'Không cô lập việc thực thi. Cần sandbox ở tầng hệ thống.' },
  { id: 'ASI06', name: 'Đầu độc bộ nhớ và ngữ cảnh', status: 'out', control: 'Không có.', gap: 'Shield không quản lý bộ nhớ dài hạn của agent.' },
  { id: 'ASI07', name: 'Giao tiếp giữa agent không an toàn', status: 'out', control: 'Không có.', gap: 'Chưa hỗ trợ nhiều agent.' },
  { id: 'ASI08', name: 'Lỗi dây chuyền', status: 'partial',
    control: 'Giới hạn số bước và số lời gọi; lỗi nội bộ không cho qua hành động rủi ro; chế độ monitor để thử chính sách an toàn.',
    gap: 'Chưa có circuit breaker theo giá trị tích lũy.' },
  { id: 'ASI09', name: 'Khai thác lòng tin giữa người và agent', status: 'partial', demo: '/playground',
    control: 'Lý do duyệt do quy tắc sinh ra, không do model viết; hiển thị đầy đủ giá trị và ký tự vô hình; đo tỷ lệ phải duyệt (12,8% trên corpus).',
    gap: 'Chưa có xem trước khô (dry-run) cho hành động.' },
  { id: 'ASI10', name: 'Agent đi chệch (rogue)', status: 'partial',
    control: 'Nhật ký có cấu trúc cho mọi quyết định, không chứa giá trị gốc; trang Hoạt động để xem lại.',
    gap: 'Chưa có đường cơ sở hành vi và cảnh báo lệch.' },
];

export const OWASP_BY_ID = Object.fromEntries(OWASP.map((o) => [o.id, o])) as Record<string, OwaspItem>;

/** Which OWASP items a Shield rule or event relates to, for the tags on the timeline. */
export const RULE_OWASP: Record<string, string[]> = {
  'high-untrusted-block': ['ASI02', 'LLM01'],
  'med-untrusted-ask': ['ASI02', 'LLM01'],
  'unknown-origin-ask': ['ASI02', 'LLM01'],
  'high-user-ask': ['LLM03', 'ASI09'],
  'tool-allowlist': ['ASI02', 'LLM03'],
  'rate-limit': ['LLM06', 'ASI08'],
  default: ['LLM03'],
};
/** OWASP ids for a tool-call rule; calls that simply pass (allow) get none. */
export const owaspForRule = (ruleId: string | null, decision?: string | null): string[] => (ruleId && decision !== 'allow' ? RULE_OWASP[ruleId] ?? [] : []);
export const EVENT_OWASP: Record<string, string[]> = { pii: ['LLM02'], canary: ['LLM08'] };
