const KNOWN_MESSAGES: Record<string, string> = {
  'Payments are not configured': 'Hệ thống thanh toán SePay chưa được cấu hình trên môi trường này.',
  'This plan is free': 'Gói này là gói miễn phí.',
  'Invoice not found': 'Không tìm thấy hóa đơn.',
  'Not authenticated': 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  'API keys need an active Team plan': 'Bạn cần gói Team đang hoạt động để tạo API key.',
  'API key not found': 'Không tìm thấy API key này.',
};

const localizeApiError = (message: string) => {
  if (KNOWN_MESSAGES[message]) return KNOWN_MESSAGES[message];
  const quota = /^Monthly run limit reached on the (.+) plan\./.exec(message);
  if (quota) return `Bạn đã dùng hết hạn mức lượt chạy trong tháng của gói ${quota[1]}. Hãy nâng cấp để tiếp tục.`;
  return message;
};

export const errorMessage = (e: unknown) => {
  const raw = (e as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error?.message;
  return raw ? localizeApiError(raw) : 'Đã có lỗi xảy ra. Vui lòng thử lại.';
};
