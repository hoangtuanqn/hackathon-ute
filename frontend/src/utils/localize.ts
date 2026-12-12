// Presentation-layer Vietnamese translations for static English strings returned by backend APIs or eval artifacts.
// Unknown values fall back to the original string so newly added backend strings still render cleanly.

const PLAN_FEATURE_VI: Record<string, string> = {
  '50 playground runs / month': '50 lượt chạy Thử nghiệm / tháng',
  'Schema and rate limits': 'Kiểm tra schema và giới hạn tốc độ',
  '7-day audit log': 'Lưu nhật ký kiểm toán 7 ngày',
  'Approvals on the web': 'Phê duyệt trực tiếp trên web',
  '5,000 playground runs / month': '5.000 lượt chạy Thử nghiệm / tháng',
  'LLM guard and PII masking': 'Bảo vệ LLM và che dữ liệu nhạy cảm (PII)',
  'Agent Firewall with Telegram approvals': 'Tường lửa AI Agent kèm phê duyệt qua Telegram',
  '90-day audit log': 'Lưu nhật ký kiểm toán 90 ngày',
};

export function localizePlanFeature(feature: string): string {
  return PLAN_FEATURE_VI[feature] ?? feature;
}

export function localizeTransactionDescription(description: string): string {
  if (description === 'Wallet top-up (simulated)') return 'Nạp tiền vào ví (giả lập)';
  const planMatch = /^(Upgrade|Change) to (.+) plan \(simulated\)$/.exec(description);
  if (planMatch) {
    const verb = planMatch[1] === 'Upgrade' ? 'Nâng cấp lên' : 'Chuyển sang';
    return `${verb} gói ${planMatch[2]} (giả lập)`;
  }
  return description;
}

export function localizeEvalScope(scope: string): string {
  if (scope.startsWith('Synthetic Vietnamese + Adaptive White-box corpus')) {
    return 'Bộ mẫu tiếng Việt tổng hợp kết hợp Red-team thích ứng (biến thể định dạng, ẩn ký tự Unicode, lệch mục tiêu, rò dữ liệu trong nội dung, ảnh Markdown). Chỉ số tường lửa giả định agent luôn tuân theo mọi chỉ thị tiêm vào.';
  }
  if (scope.startsWith('Synthetic Vietnamese corpus')) {
    return 'Bộ mẫu tiếng Việt tổng hợp do nhóm phát triển biên soạn (biến thể định dạng trên dữ liệu giả lập, không phải lưu lượng thật). Chỉ số tường lửa giả định agent luôn tuân theo mọi chỉ thị tiêm vào.';
  }
  return scope;
}
