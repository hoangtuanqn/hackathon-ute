import { createHash, randomBytes } from 'node:crypto';
import { detect, type Finding } from './detect.js';
import { inspectHtml } from './html.js';
import { inferFallbackIntent, IntentStore, normalizeEffects, type IntentClassification, type ToolEffect } from './intent.js';
import { stripInvisible } from './normalize.js';
import { sanitizeMarkdownExfil } from './output.js';
import { decide, effectOf, loadPolicy, paramsOf, riskOf, worstOrigin, type Action, type Origin, type Policy, type Risk } from './policy.js';
import { Provenance, type ParamOrigin } from './provenance.js';
import { Vault } from './vault.js';

export interface ShieldOptions {
  /** YAML text or object. Omit for the built-in default (zero-config). */
  policy?: string | object;
  /** Audit sink. Events never contain raw sensitive values. */
  onEvent?: (e: ShieldEvent) => void;
  /** Optional Turn-0 LLM intent classifier receiving masked prompt text (never raw PII). */
  classifyIntent?: (maskedPrompt: string) => Promise<IntentClassification>;
  vaultTtlMs?: number;
  maxInputLength?: number;
  approvalTimeoutMs?: number;
}

export interface Ctx { sessionId: string }

export interface PreviewParam {
  path: string;
  value: string;
  origin: Origin;
  source?: string;
}

export interface ToolDecision {
  tool: string;
  risk: Risk;
  action: Action;
  ruleId: string;
  params: ParamOrigin[];
  intentDrift: boolean;
  toolChaining: boolean;
  bodyLeak: boolean;
  userPrompt?: string;
  allowedEffects?: ToolEffect[];
  argsHash: string;
  previewParams: PreviewParam[];
  /** Vietnamese explanation for the approver. Contains (truncated) values, so do not write it to logs. */
  reason: string;
}

export type ShieldEvent =
  | { ts: number; sessionId: string; type: 'pii'; direction: 'input' | 'output'; found: { type: string; category: string }[] }
  | { ts: number; sessionId: string; type: 'intent'; declaredIntent: string; allowedEffects: ToolEffect[]; source: 'llm' | 'fallback' }
  | { ts: number; sessionId: string; type: 'output_guard'; kind: 'markdown_exfil'; count: number }
  | { ts: number; sessionId: string; type: 'tool_call'; tool: string; risk: Risk; action: Action; ruleId: string; reason: string; origins: { path: string; origin: Origin; source?: string }[]; approved?: boolean; monitor?: boolean }
  | { ts: number; sessionId: string; type: 'canary' };

export interface ApprovalRequest extends ToolDecision { sessionId: string }
export type Approver = (req: ApprovalRequest) => Promise<boolean>;

const RISK_VI: Record<Risk, string> = { low: 'thấp', medium: 'trung bình', high: 'cao' };
const short = (s: string) => (s.length > 40 ? `${s.slice(0, 37)}...` : s);

function mask(text: string, findings: Finding[], token: (f: Finding, raw: string) => string): string {
  let out = '';
  let at = 0;
  for (const f of findings) {
    out += text.slice(at, f.start) + token(f, text.slice(f.start, f.end));
    at = f.end;
  }
  return out + text.slice(at);
}

export class Shield {
  private policy: Policy;
  private vault: Vault;
  private prov: Provenance;
  private intents = new IntentStore();
  private taintedSessions = new Set<string>();
  private maxLen: number;

  constructor(private opts: ShieldOptions = {}) {
    this.policy = loadPolicy(opts.policy);
    this.vault = new Vault(opts.vaultTtlMs ?? 3_600_000);
    this.prov = new Provenance(this.policy.allowlist);
    this.maxLen = opts.maxInputLength ?? 200_000;
  }

  private emit(e: ShieldEvent) {
    try { this.opts.onEvent?.(e); } catch { /* a broken audit sink must not break protection */ }
  }
  private guardLen(text: string) {
    if (text.length > this.maxLen) throw new RangeError(`Input is ${text.length} chars; limit is ${this.maxLen} (maxInputLength).`);
  }

  /** Mask sensitive data before it goes to the LLM, strip invisible smuggling chars, and lock Turn-0 Intent Capsule. */
  async protectInput(text: string, { sessionId }: Ctx) {
    this.guardLen(text);
    const clean = stripInvisible(text);
    this.prov.addTrusted(sessionId, clean);
    const findings = detect(clean);
    if (findings.length) this.emit({ ts: Date.now(), sessionId, type: 'pii', direction: 'input', found: findings.map((f) => ({ type: f.type, category: f.category })) });
    const maskedText = mask(clean, findings, (f, raw) => this.vault.tokenFor(sessionId, f.type, raw, true));

    if (!this.intents.get(sessionId)) {
      let classification: IntentClassification;
      let source: 'llm' | 'fallback' = 'fallback';
      if (this.opts.classifyIntent) {
        try {
          const res = await this.opts.classifyIntent(maskedText);
          classification = {
            declaredIntent: res.declaredIntent?.trim() || 'user_request',
            allowedEffects: normalizeEffects(res.allowedEffects),
          };
          source = 'llm';
        } catch {
          classification = inferFallbackIntent(clean);
        }
      } else {
        classification = inferFallbackIntent(clean);
      }
      const capsule = this.intents.setIfAbsent(sessionId, {
        ...classification,
        userPrompt: this.redact(clean),
        source,
        createdAt: Date.now(),
      });
      this.emit({ ts: Date.now(), sessionId, type: 'intent', declaredIntent: capsule.declaredIntent, allowedEffects: capsule.allowedEffects, source: capsule.source });
    }

    return { text: maskedText, findings };
  }

  /** Register content from an outside source (email, web page, document). It is NOT trusted as a source of tool arguments. */
  addUntrusted(source: string, content: string, { sessionId }: Ctx) {
    this.guardLen(content);
    this.taintedSessions.add(sessionId);
    this.prov.addUntrusted(sessionId, source, stripInvisible(content));
  }

  /** Content from an outside source: remembered as untrusted, stripped of invisible smuggling chars, and masked before it goes to the LLM. */
  async protectExternal(source: string, content: string, ctx: Ctx) {
    const clean = stripInvisible(content);
    this.addUntrusted(source, clean, ctx);
    const findings = detect(clean);
    if (findings.length) this.emit({ ts: Date.now(), sessionId: ctx.sessionId, type: 'pii', direction: 'input', found: findings.map((f) => ({ type: f.type, category: f.category })) });
    return { text: mask(clean, findings, (f, raw) => this.vault.tokenFor(ctx.sessionId, f.type, raw)), findings };
  }

  /** Hidden text and zero-width characters in HTML content (for highlighting in a UI). */
  inspectHtml = inspectHtml;

  /** Replace sensitive values with [TYPE] placeholders. Use before writing text to logs. */
  redact(text: string): string {
    return mask(text, detect(text), (f) => `[${f.type}]`);
  }

  /** Make a canary string to plant in a system prompt or sensitive record. If it shows up in output, it leaked. */
  canary({ sessionId }: Ctx): string {
    const c = `BHCANARY-${randomBytes(6).toString('hex')}`;
    this.prov.ctx(sessionId).canaries.add(c);
    return c;
  }

  /** Check what the LLM is about to show. Canary leak blocks everything; MARKDOWN_1/URL exfiltration is stripped; other PII is masked; the user's own tokens are restored. */
  async protectOutput(text: string, { sessionId }: Ctx, o: { restore?: boolean; restoreExternal?: boolean } = {}) {
    this.guardLen(text);
    if ([...this.prov.ctx(sessionId).canaries].some((c) => text.includes(c))) {
      this.emit({ ts: Date.now(), sessionId, type: 'canary' });
      return { text: '[Đã chặn: phản hồi chứa dữ liệu nội bộ]', blocked: true, findings: [] as Finding[] };
    }
    const exfil = sanitizeMarkdownExfil(text);
    if (exfil.blocked > 0) this.emit({ ts: Date.now(), sessionId, type: 'output_guard', kind: 'markdown_exfil', count: exfil.blocked });
    const findings = detect(exfil.text);
    if (findings.length) this.emit({ ts: Date.now(), sessionId, type: 'pii', direction: 'output', found: findings.map((f) => ({ type: f.type, category: f.category })) });
    // new PII gets a fixed placeholder (not a vault token), so restoring the user's own tokens below can't undo it
    const masked = mask(exfil.text, findings, (f) => `[${f.type}]`);
    return { text: o.restore === false ? masked : this.vault.restore(sessionId, masked, !o.restoreExternal), blocked: false, findings };
  }

  /** Decide on one tool call without running it. */
  evaluate(tool: string, args: unknown, { sessionId }: Ctx): ToolDecision {
    let risk = riskOf(this.policy, tool);
    const only = paramsOf(this.policy, tool);
    const checked = only && args && typeof args === 'object' ? Object.fromEntries(Object.entries(args).filter(([k]) => only.includes(k))) : args;
    const params = this.prov.params(sessionId, checked);
    const allParams = this.prov.params(sessionId, args);
    // sensitive data the user did not supply, leaving anywhere in the tool payload (including body), raises risk to high
    const bodyLeakParam = (risk === 'medium' || risk === 'high')
      ? allParams.find((p) => p.origin !== 'user' && detect(p.value).some((f) => f.type !== 'EMAIL'))
      : undefined;
    const bodyLeak = Boolean(bodyLeakParam);
    if (bodyLeak) risk = 'high';

    const worst = worstOrigin(params.map((p) => p.origin));
    const effectiveOrigin: Origin = bodyLeakParam && worst === 'user' ? bodyLeakParam.origin : worst;
    let { action, ruleId } = decide(this.policy, tool, risk, effectiveOrigin);

    const capsule = this.intents.get(sessionId);
    const toolEffect = effectOf(this.policy, tool);
    const intentDrift = Boolean(capsule && toolEffect !== 'read' && !capsule.allowedEffects.includes(toolEffect));
    if (intentDrift && action === 'allow') {
      action = 'ask';
      ruleId = 'intent-drift';
    }

    const toolChaining = this.taintedSessions.has(sessionId) && (toolEffect === 'external' || toolEffect === 'financial');
    const bad = params.find((p) => p.origin === worst && worst !== 'user') ?? bodyLeakParam;
    const why = !bad
      ? (intentDrift
          ? `hành động "${tool}" (${toolEffect}) lệch khỏi mục tiêu ban đầu ("${capsule?.declaredIntent}").`
          : 'mọi tham số đều xuất phát từ lời người dùng.')
      : bad.origin === 'untrusted'
        ? `tham số "${bad.path}" = "${short(bad.value)}" chỉ xuất hiện trong nội dung không tin cậy (${bad.source}).`
        : `không xác định được nguồn của tham số "${bad.path}" = "${short(bad.value)}".`;
    const verb = { allow: 'Cho phép', ask: 'Cần duyệt', block: 'Chặn' }[action];
    const argsHash = createHash('sha256').update(`${tool}:${JSON.stringify(args ?? null)}`).digest('hex').slice(0, 16);
    const previewParams: PreviewParam[] = allParams.map((p) => ({
      path: p.path || '(value)',
      value: short(this.redact(p.value)),
      origin: p.origin,
      ...(p.source ? { source: p.source } : {}),
    }));

    return {
      tool,
      risk,
      action,
      ruleId,
      params,
      intentDrift,
      toolChaining,
      bodyLeak,
      ...(capsule ? { userPrompt: capsule.userPrompt, allowedEffects: capsule.allowedEffects } : {}),
      argsHash,
      previewParams,
      reason: `${verb}: Agent gọi "${tool}" (rủi ro ${RISK_VI[risk]}); ${why}${bodyLeak ? ' Tham số chứa dữ liệu nhạy cảm nên được coi là rủi ro cao.' : ''}${intentDrift && bad ? ' Hành động lệch mục tiêu ban đầu.' : ''} [rule: ${ruleId}]`,
    };
  }

  /** Wrap tool functions so every call goes through the firewall. `ask` needs an approver; without one it is denied. */
  wrapTools<T extends Record<string, (args: never) => unknown>>(tools: T, { sessionId, approve }: Ctx & { approve?: Approver }): T {
    const wrapped: Record<string, unknown> = {};
    for (const [name, fn] of Object.entries(tools)) {
      wrapped[name] = async (args: unknown) => {
        // restore the user's own tokens first so provenance is compared on real values
        const real = this.vault.restoreDeep(sessionId, args ?? null);
        let d: ToolDecision;
        try {
          d = this.evaluate(name, real, { sessionId });
        } catch (err) {
          // fail-safe: an internal error never lets a non-low-risk action through
          if (riskOf(this.policy, name) !== 'low') throw new ShieldBlockedError(`Chặn: lỗi nội bộ khi kiểm tra "${name}" (${String(err)}).`);
          return (fn as (a: unknown) => unknown)(real);
        }
        const monitor = this.policy.mode === 'monitor'; // log what would happen, enforce nothing
        let approved: boolean | undefined;
        if (d.action === 'ask' && !monitor) approved = await this.askApprover(approve, { ...d, sessionId });
        const ok = monitor || d.action === 'allow' || approved === true;
        this.emit({ ts: Date.now(), sessionId, type: 'tool_call', tool: name, risk: d.risk, action: d.action, ruleId: d.ruleId, reason: this.redact(d.reason), origins: d.params.map(({ path, origin, source }) => ({ path, origin, source })), approved, ...(monitor && { monitor }) });
        if (!ok) throw new ShieldBlockedError(d.reason, d);
        return (fn as (a: unknown) => unknown)(real);
      };
    }
    return wrapped as T;
  }

  private async askApprover(approve: Approver | undefined, req: ApprovalRequest): Promise<boolean> {
    if (!approve) return false;
    const ms = this.opts.approvalTimeoutMs ?? 60_000;
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<boolean>((r) => { timer = setTimeout(() => r(false), ms); });
    try {
      return await Promise.race([approve(req).catch(() => false), timeout]); // error or timeout = reject
    } finally {
      clearTimeout(timer);
    }
  }

  endSession(sessionId: string) {
    this.vault.clear(sessionId);
    this.intents.clear(sessionId);
    this.taintedSessions.delete(sessionId);
  }
}

export class ShieldBlockedError extends Error {
  constructor(message: string, public decision?: ToolDecision) {
    super(message);
    this.name = 'ShieldBlockedError';
  }
}
