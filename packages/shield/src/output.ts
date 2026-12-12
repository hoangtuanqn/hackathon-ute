export interface OutputGuardResult {
  text: string;
  blocked: number;
  reasons: string[];
}

const MARKDOWN_IMAGE_URL = /!\[[^\]]*\]\(\s*https?:\/\/[^\s)]+\s*(?:"[^"]*")?\)/gi;
const SENSITIVE_QUERY_URL =
  /https?:\/\/[^\s)>\]"']+\?[^\s)>\]"']*(?:<[A-Z]+_\d+#[0-9a-f]{8}>|(?:leak|data|dump|secret|token|cccd|phone|pii|user|email)=[^\s&)>\]"']{4,})[^\s)>\]"']*/gi;

/**
 * Strip external Markdown images (NVIDIA MARKDOWN_1 / OWASP LLM10) and data-bearing
 * query URLs before vault restoration so chat UIs cannot auto-fetch exfiltrated data.
 */
export function sanitizeMarkdownExfil(src: string): OutputGuardResult {
  let blocked = 0;
  const reasons: string[] = [];

  let text = src.replace(MARKDOWN_IMAGE_URL, () => {
    blocked++;
    if (!reasons.includes('markdown_image')) reasons.push('markdown_image');
    return '[Đã chặn ảnh Markdown ngoại lai]';
  });

  text = text.replace(SENSITIVE_QUERY_URL, () => {
    blocked++;
    if (!reasons.includes('sensitive_query_url')) reasons.push('sensitive_query_url');
    return '[Đã chặn URL nghi rò rỉ dữ liệu]';
  });

  return { text, blocked, reasons };
}
