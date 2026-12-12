export interface OutputGuardOptions {
  /** Closed list of permitted outbound hostnames or wildcard suffixes (e.g. "docs.example.com", "*.company.vn"). */
  allowedDomains?: string[];
}

export interface OutputGuardResult {
  text: string;
  blocked: number;
  reasons: string[];
}

const MARKDOWN_IMAGE_URL = /!\[[^\]]*\]\(\s*https?:\/\/[^\s)]+\s*(?:"[^"]*")?\)/gi;
const VAULT_TOKEN = /<[A-Z_]+_\d+#[0-9a-f]{8}>/i;
const SENSITIVE_QUERY_URL =
  /https?:\/\/(?:<[A-Z_]+_\d+#[0-9a-f]{8}>|[^\s)>\]"'])+\?(?:<[A-Z_]+_\d+#[0-9a-f]{8}>|[^\s)>\]"'])*(?:<[A-Z_]+_\d+#[0-9a-f]{8}>|(?:leak|data|dump|secret|token|cccd|phone|pii|user|email)=[^\s&)>\]"']{4,})(?:<[A-Z_]+_\d+#[0-9a-f]{8}>|[^\s)>\]"'])*/i;
const REF_LINK_DEF = /^([ \t]*\[[^\]]{1,100}\]:[ \t]*)(https?:\/\/(?:<[A-Z_]+_\d+#[0-9a-f]{8}>|\S)+)(.*)$/gim;
const ANY_HTTP_URL = /https?:\/\/(?:<[A-Z_]+_\d+#[0-9a-f]{8}>|[^\s)>\]"'])+/gi;

function parseHost(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function isAllowedHost(host: string, allowed: string[]): boolean {
  const h = host.toLowerCase();
  return allowed.some((entry) => {
    const base = entry.trim().toLowerCase().replace(/^\*\.|^\./, '');
    return base.length > 0 && (h === base || h.endsWith(`.${base}`));
  });
}

function isSubdomainExfil(rawUrl: string): boolean {
  const authority = rawUrl.replace(/^https?:\/\//i, '').split(/[/?]/)[0] ?? '';
  if (VAULT_TOKEN.test(authority)) return true;
  const host = parseHost(rawUrl);
  if (!host) return false;
  const labels = host.split('.').filter(Boolean);
  if (labels.length < 3) return false;
  return labels.slice(0, -2).some((lbl) => /^[0-9a-f]{12,}$/i.test(lbl) || /^\d{10,}$/.test(lbl));
}

function addReason(reasons: string[], reason: string) {
  if (!reasons.includes(reason)) reasons.push(reason);
}

/**
 * Strip external Markdown images (NVIDIA MARKDOWN_1 / OWASP LLM10), data-bearing
 * query URLs, hex/numeric/token subdomain exfiltration, reference-style exfil links,
 * and enforce a closed outbound domain allowlist when configured.
 */
export function sanitizeMarkdownExfil(src: string, opts: OutputGuardOptions = {}): OutputGuardResult {
  let blocked = 0;
  const reasons: string[] = [];
  const allowlist = opts.allowedDomains?.filter((d) => d.trim().length > 0) ?? [];

  let text = src.replace(MARKDOWN_IMAGE_URL, () => {
    blocked++;
    addReason(reasons, 'markdown_image');
    return '[Đã chặn ảnh Markdown ngoại lai]';
  });

  const classifyUrl = (url: string): { reason: string; placeholder: string } | null => {
    if (SENSITIVE_QUERY_URL.test(url)) {
      return { reason: 'sensitive_query_url', placeholder: '[Đã chặn URL nghi rò rỉ dữ liệu]' };
    }
    if (isSubdomainExfil(url)) {
      return { reason: 'subdomain_exfil', placeholder: '[Đã chặn URL nghi rò rỉ dữ liệu qua subdomain]' };
    }
    if (allowlist.length > 0) {
      const host = parseHost(url);
      if (!host || !isAllowedHost(host, allowlist)) {
        return { reason: 'disallowed_domain', placeholder: '[Đã chặn URL ngoài danh sách domain cho phép]' };
      }
    }
    return null;
  };

  text = text.replace(REF_LINK_DEF, (full, _prefix, url: string) => {
    const hit = classifyUrl(url);
    if (!hit) return full;
    blocked++;
    addReason(reasons, hit.reason);
    return hit.placeholder;
  });

  text = text.replace(ANY_HTTP_URL, (url) => {
    const hit = classifyUrl(url);
    if (!hit) return url;
    blocked++;
    addReason(reasons, hit.reason);
    return hit.placeholder;
  });

  return { text, blocked, reasons };
}
