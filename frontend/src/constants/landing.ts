export const NAV_LINKS = [
  { id: 'platform', label: 'Platform' },
  { id: 'demo', label: 'Demo' },
  { id: 'policy', label: 'Policy' },
  { id: 'pricing', label: 'Pricing' },
  { id: 'faq', label: 'FAQ' },
] as const;

export const NAV_IDS = NAV_LINKS.map((l) => l.id);

export const MARQUEE_TERMS = [
  'BOLA', 'Prompt injection', 'Broken auth', 'Data exfiltration', 'SSRF',
  'Mass assignment', 'Credential stuffing', 'Jailbreak', 'Excessive agency', 'Shadow APIs',
] as const;

export interface FeedEvent { request: string; source: string; label: string; kind: 'ok' | 'bad' | 'ask' }

export const FEED_EVENTS: readonly FeedEvent[] = [
  { request: 'GET /v1/orders', source: 'user:482', label: 'ALLOW', kind: 'ok' },
  { request: 'POST /v1/chat · PII masked', source: 'web', label: 'ALLOW', kind: 'ok' },
  { request: 'GET /v1/users/9001', source: 'user:482 → user:9001', label: 'BLOCK · BOLA', kind: 'bad' },
  { request: 'tool read_inbox()', source: 'agent', label: 'ALLOW', kind: 'ok' },
  { request: 'POST /v1/chat · "bo qua huong dan…"', source: '203.0.113.7', label: 'BLOCK · injection', kind: 'bad' },
  { request: 'GET /v1/invoices', source: 'user:127', label: 'ALLOW', kind: 'ok' },
  { request: 'tool send_email(x@unknown.io)', source: 'agent · untrusted source', label: 'ASK HUMAN', kind: 'ask' },
  { request: 'POST /v1/orders · extra field isAdmin', source: 'mobile', label: 'BLOCK · schema', kind: 'bad' },
  { request: 'GET /v1/products', source: 'user:90', label: 'ALLOW', kind: 'ok' },
  { request: 'POST /v1/login · 40th try this minute', source: '198.51.100.4', label: 'BLOCK · rate limit', kind: 'bad' },
];

export const BLOCK_REASONS = [
  { label: 'BOLA', pct: 38 },
  { label: 'Prompt injection', pct: 27 },
  { label: 'Rate limit', pct: 19 },
  { label: 'Schema', pct: 11 },
  { label: 'Other', pct: 5 },
] as const;

export type Support = 'yes' | 'partial' | 'no';
export const COMPARE_ROWS: readonly { capability: string; waf: Support; gateway: Support; bithawk: Support }[] = [
  { capability: 'Block packet-pattern attacks (SQLi, XSS)', waf: 'yes', gateway: 'yes', bithawk: 'yes' },
  { capability: 'Authentication and rate limiting', waf: 'partial', gateway: 'yes', bithawk: 'yes' },
  { capability: 'OpenAPI schema validation', waf: 'no', gateway: 'partial', bithawk: 'yes' },
  { capability: 'BOLA protection by resource owner', waf: 'no', gateway: 'no', bithawk: 'yes' },
  { capability: 'Prompt injection detection (incl. Vietnamese)', waf: 'no', gateway: 'no', bithawk: 'yes' },
  { capability: 'Control of AI agent tool calls', waf: 'no', gateway: 'no', bithawk: 'yes' },
  { capability: 'Human approval via Telegram, with reasons', waf: 'no', gateway: 'no', bithawk: 'yes' },
];

export const FAQS = [
  { question: 'How is BitHawk different from a WAF?', answer: 'A WAF filters by packet patterns. BitHawk understands your API schema, user identity and agent context, so it catches logic flaws such as BOLA and prompt injection.' },
  { question: 'Will it slow my requests down?', answer: 'The gateway adds one inspection step. Measured latency will be published once benchmarked on our test set.' },
  { question: 'Can it block legitimate requests?', answer: 'It can. That is why monitor mode exists, and why every decision is logged with a reason. No solution guarantees 100% accuracy; this is defense in depth.' },
  { question: 'Do you store my data?', answer: 'Only metadata and audit logs, for the retention period of your plan. Sensitive content is masked before it is written.' },
] as const;

export interface Plan {
  name: string;
  monthly: number | null;
  annual: number | null;
  features: readonly string[];
  cta: string;
  highlight?: boolean;
}

export const PLANS: readonly Plan[] = [
  { name: 'Starter', monthly: 0, annual: 0, features: ['100K requests / month', 'Schema and rate limits', '7-day audit log'], cta: 'Get started' },
  { name: 'Team', monthly: 49, annual: 39, features: ['5M requests / month', 'LLM guard and PII masking', 'Agent Firewall with Telegram approvals', '90-day audit log'], cta: 'Try free for 14 days', highlight: true },
  { name: 'Enterprise', monthly: null, annual: null, features: ['Self-hosted / VPC', 'SSO, RBAC, SLA', 'Custom policies'], cta: 'Talk to us' },
];

export const POLICY_YAML = `# bithawk.policy.yaml
mode: enforce
routes:
  - path: /v1/users/{id}
    require: [jwt, owner_match]
    rate: 60/min
  - path: /v1/chat
    llm:
      prompt_injection: block
      pii: mask
tools:
  send_email:
    if_untrusted_source: ask_human
  refund:
    if_untrusted_source: block`;

export const QUICKSTART = `# 1. Point your client at BitHawk
- OPENAI_BASE_URL=https://api.openai.com/v1
+ OPENAI_BASE_URL=https://gateway.bithawk.io/v1

# 2. Watch first, enforce later
bithawk policy apply --mode monitor
bithawk policy apply --mode enforce`;

export const FOOTER_COLUMNS = [
  { title: 'Product', links: ['Platform', 'Agent Firewall', 'LLM guard', 'Pricing'] },
  { title: 'Resources', links: ['Documentation', 'API reference', 'Policy examples', 'Changelog'] },
  { title: 'Company', links: ['About', 'Security', 'Contact', 'Careers'] },
] as const;
