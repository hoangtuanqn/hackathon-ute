import { randomBytes } from 'node:crypto';
import { hashToolArgs } from './canonical.js';
import { CATEGORY, detect, type EntityType, type Finding } from './detect.js';
import { generalize } from './generalize.js';
import { inspectHtml, stripHidden } from './html.js';
import { inferFallbackIntent, IntentStore, normalizeEffects, type IntentCapsule, type IntentClassification, type ToolEffect } from './intent.js';
import { fold, normalize, showInvisible, stripInvisible } from './normalize.js';
import { sanitizeMarkdownExfil } from './output.js';
import { allowedOf, decide, effectOf, loadPolicy, paramsOf, riskOf, worstOrigin, type Action, type Origin, type Policy, type Risk } from './policy.js';
import { isListed, Provenance, type ParamOrigin } from './provenance.js';
import { Vault } from './vault.js';

export interface ShieldOptions {
  /** YAML text or object. Omit for the built-in default (zero-config). */
  policy?: string | object;
  /** Audit sink. Events never contain raw sensitive values. */
  onEvent?: (e: ShieldEvent) => void;
  vaultTtlMs?: number;
  maxInputLength?: number;
  approvalTimeoutMs?: number;
  /** Extra detector (e.g. an LLM) for what patterns cannot find. It can only add masking, never remove it. */
  detector?: (text: string) => Promise<{ type: EntityType; text: string }[]>;
  /** The detector failed. */
  onDetectorError?: (err: unknown) => void;
  /** 'patterns' (default) keeps going with pattern masking only; 'block' rethrows, so no text leaves half checked. */
  onDetectorFailure?: 'patterns' | 'block';
  /** Action if deterministic pre-egress rescan still detects raw sensitive text ('redact' default, or 'block'). */
  onEgressLeak?: 'redact' | 'block';
  /** Also replace exact amounts with rough ones and birth dates with ages, in input and outside content. Cannot be undone. */
  generalize?: boolean;
  /** Optional Turn-0 LLM intent classifier receiving masked prompt text (never raw PII). */
  classifyIntent?: (maskedPrompt: string) => Promise<IntentClassification>;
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
  | { ts: number; sessionId: string; type: 'pii'; direction: 'input' | 'output'; source?: string; found: { type: string; category: string }[] }
  | { ts: number; sessionId: string; type: 'intent'; capsuleId: string; declaredIntent: string; allowedEffects: ToolEffect[]; deniedEffects: ToolEffect[]; source: 'llm' | 'fallback'; signature: string }
  | { ts: number; sessionId: string; type: 'output_guard'; kind: 'markdown_exfil'; count: number }
  | { ts: number; sessionId: string; type: 'tool_call'; tool: string; risk: Risk; action: Action; ruleId: string; reason: string; origins: { path: string; origin: Origin; source?: string }[]; approved?: boolean; monitor?: boolean }
  | { ts: number; sessionId: string; type: 'canary' };

export interface ApprovalRequest extends ToolDecision { sessionId: string }
export type Approver = (req: ApprovalRequest) => Promise<boolean>;

// markdown images and embeds that a chat UI would fetch on its own: a classic way to leak data in a URL
const AUTO_FETCH = /!\[[^\]]{0,500}\]\([^)]{0,2000}\)|!\[[^\]]{0,500}\]\[[^\]]{0,100}\]|<(?:img|iframe|embed|object|video|audio|source)\b[^>]{0,2000}>/gi;
const stripAutoFetch = (s: string) => s.replace(AUTO_FETCH, '[nội dung tự tải đã bị chặn]');
const RISK_VI: Record<Risk, string> = { low: 'thấp', medium: 'trung bình', high: 'cao' };
// the approver must see the real value: invisible characters are spelled out and only very long values are cut
const short = (s: string) => { const v = showInvisible(s); return v.length > 200 ? `${v.slice(0, 197)}...` : v; };

const TOKEN = /<[A-Za-z_]+_\d+#[0-9a-fA-F]{8}>/g;

// this many words in a row copied from a confidential text count as a leak
const COPIED_WORDS = 10;
const words = (s: string) => fold(normalize(s).text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** Cut vault tokens out of the findings, so a detector that reads one as a name cannot break it. */
function outsideTokens(text: string, findings: Finding[]): Finding[] {
  const tokens = [...text.matchAll(TOKEN)].map((m) => [m.index, m.index + m[0].length] as const);
  return findings.flatMap((f) => {
    const pieces: Finding[] = [];
    let at = f.start;
    for (const [s, e] of [...tokens, [f.end, f.end] as const]) {
      if (e <= at) continue;
      const piece = text.slice(at, Math.min(s, f.end));
      const start = at + piece.length - piece.trimStart().length;
      if (piece.trim().length >= 2) pieces.push({ ...f, start, end: start + piece.trim().length });
      at = e;
      if (at >= f.end) break;
    }
    return pieces;
  });
}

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
  private secretRuns = new Map<string, string[]>();
  private maxLen: number;
  // shortcut: counts live until endSession, so a long-running server should call it when a conversation ends
  private calls = new Map<string, number>();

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

  /** Pattern findings plus the extra detector's. Overlapping spans are merged, so nothing already found gets exposed. */
  private async findAll(text: string): Promise<Finding[]> {
    const found = detect(text);
    if (!this.opts.detector) return found;
    try {
      const all = [...found];
      for (const m of await this.opts.detector(text)) {
        if (!Object.hasOwn(CATEGORY, m.type) || m.text.trim().length < 2) continue;
        for (let at = text.indexOf(m.text); at >= 0; at = text.indexOf(m.text, at + m.text.length))
          all.push({ type: m.type, category: CATEGORY[m.type], start: at, end: at + m.text.length });
      }
      const merged: Finding[] = [];
      for (const f of all.sort((a, b) => a.start - b.start || b.end - a.end)) {
        const last = merged[merged.length - 1];
        if (!last || f.start >= last.end) { merged.push({ ...f }); continue; }
        last.end = Math.max(last.end, f.end);
        if (found.includes(f)) Object.assign(last, { type: f.type, category: f.category }); // patterns are precise about the type
      }
      return merged;
    } catch (err) {
      this.opts.onDetectorError?.(err);
      if (this.opts.onDetectorFailure === 'block') throw err;
      return found;
    }
  }

  private rough(text: string) {
    return this.opts.generalize ? generalize(text) : text;
  }

  /** Fail-closed deterministic rescan right before masked text crosses the gateway boundary. */
  private verifyPreEgress(text: string, sessionId: string): string {
    const stray = outsideTokens(text, detect(text));
    if (!stray.length) return text;
    this.emit({ ts: Date.now(), sessionId, type: 'pii', direction: 'input', found: stray.map((f) => ({ type: f.type, category: f.category })) });
    if (this.opts.onEgressLeak === 'block' || (this.opts.onEgressLeak === undefined && this.opts.onDetectorFailure === 'block')) {
      throw new ShieldBlockedError('Chặn: phát hiện dữ liệu nhạy cảm còn sót trước khi gửi ra ngoài.');
    }
    return mask(text, stray, (f) => `[${f.type}]`);
  }

  /** Mask sensitive data before it goes to the LLM, strip invisible smuggling chars, and lock Turn-0 Intent Capsule. */
  async protectInput(input: string, { sessionId }: Ctx) {
    this.guardLen(input);
    const text = stripInvisible(input); // hidden characters must not reach the model
    const findings = await this.findAll(text);
    this.prov.addTrusted(sessionId, text); // only a message that was accepted counts as typed by the user
    if (findings.length) this.emit({ ts: Date.now(), sessionId, type: 'pii', direction: 'input', found: findings.map((f) => ({ type: f.type, category: f.category })) });
    const maskedText = this.verifyPreEgress(this.rough(mask(text, findings, (f, raw) => this.vault.tokenFor(sessionId, f.type, raw, true))), sessionId);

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
          classification = inferFallbackIntent(text);
        }
      } else {
        classification = inferFallbackIntent(text);
      }
      const capsule = this.intents.createAndLock(sessionId, {
        ...classification,
        userPrompt: this.redact(text),
        source,
        createdAt: Date.now(),
      });
      this.emit({
        ts: Date.now(),
        sessionId,
        type: 'intent',
        capsuleId: capsule.capsuleId,
        declaredIntent: capsule.declaredIntent,
        allowedEffects: capsule.allowedEffects,
        deniedEffects: capsule.deniedEffects,
        source: capsule.source,
        signature: capsule.signature,
      });
    }

    return { text: maskedText, findings };
  }

  /** Register content from an outside source (email, web page, document). It is NOT trusted as a source of tool arguments. */
  addUntrusted(source: string, content: string, { sessionId }: Ctx) {
    this.guardLen(content);
    this.taintedSessions.add(sessionId);
    this.prov.addUntrusted(sessionId, source, content);
  }

  /** Content from an outside source: remembered as untrusted, and masked before it goes to the LLM. */
  async protectExternal(source: string, raw: string, ctx: Ctx) {
    const full = stripInvisible(raw); // hidden characters must not reach the model
    this.addUntrusted(source, full, ctx); // hidden text is remembered too, so a value from it stays untrusted
    const content = stripHidden(full);
    const findings = await this.findAll(content);
    if (findings.length) this.emit({ ts: Date.now(), sessionId: ctx.sessionId, type: 'pii', direction: 'input', source, found: findings.map((f) => ({ type: f.type, category: f.category })) });
    return { text: this.verifyPreEgress(this.rough(mask(content, findings, (f, raw) => this.vault.tokenFor(ctx.sessionId, f.type, raw))), ctx.sessionId), findings };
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

  /** Text the model must not repeat back, such as the system prompt. Catches copies, not paraphrases or translations. */
  confidential(text: string, { sessionId }: Ctx) {
    const all = words(text);
    const runs = Array.from({ length: Math.max(1, all.length - COPIED_WORDS + 1) }, (_, i) => ` ${all.slice(i, i + COPIED_WORDS).join(' ')} `);
    this.secretRuns.set(sessionId, [...(this.secretRuns.get(sessionId) ?? []), ...(all.length ? runs : [])]);
  }

  /** Would this reply give away a canary or a confidential text? */
  leaks(text: string, { sessionId }: Ctx): boolean {
    const visible = stripInvisible(text);
    if ([...this.prov.ctx(sessionId).canaries].some((c) => visible.includes(c))) return true;
    const said = ` ${words(visible).join(' ')} `;
    return (this.secretRuns.get(sessionId) ?? []).some((run) => said.includes(run));
  }

  /** Check what the LLM is about to show. Canary leak blocks everything; auto-fetch embeds & exfil URLs are stripped; other PII is masked; user tokens are restored. */
  async protectOutput(raw: string, { sessionId }: Ctx, o: { restore?: boolean; restoreExternal?: boolean } = {}) {
    this.guardLen(raw);
    const stripped = stripInvisible(raw);
    const afterAuto = stripAutoFetch(stripped);
    const autoBlocked = afterAuto !== stripped ? 1 : 0;
    if (this.leaks(afterAuto, { sessionId })) {
      this.emit({ ts: Date.now(), sessionId, type: 'canary' });
      return { text: '[Đã chặn: phản hồi chứa dữ liệu nội bộ]', blocked: true, findings: [] as Finding[], restoredCount: 0 };
    }
    const exfil = sanitizeMarkdownExfil(afterAuto, { allowedDomains: this.policy.allowedOutputDomains });
    const totalGuardBlocked = autoBlocked + exfil.blocked;
    if (totalGuardBlocked > 0) this.emit({ ts: Date.now(), sessionId, type: 'output_guard', kind: 'markdown_exfil', count: totalGuardBlocked });
    const findings = outsideTokens(exfil.text, await this.findAll(exfil.text));
    if (findings.length) this.emit({ ts: Date.now(), sessionId, type: 'pii', direction: 'output', found: findings.map((f) => ({ type: f.type, category: f.category })) });
    // new PII gets a fixed placeholder (not a vault token), so restoring the user's own tokens below can't undo it
    const masked = mask(exfil.text, findings, (f) => `[${f.type}]`);
    if (o.restore === false) return { text: masked, blocked: false, findings, restoredCount: 0 };
    const restored = this.vault.restoreWithCount(sessionId, masked, !o.restoreExternal);
    return { text: restored.text, blocked: false, findings, restoredCount: restored.restoredCount };
  }

  /** Real values behind this session's tokens, for a caller that runs the tool itself. */
  restoreArgs(args: unknown, { sessionId }: Ctx): unknown {
    return this.vault.restoreDeep(sessionId, args);
  }

  /** Read-only access to the locked Turn-0 Intent Capsule for a session. */
  getIntentCapsule(sessionId: string): IntentCapsule | undefined {
    return this.intents.get(sessionId);
  }

  /** Verify the HMAC-SHA256 integrity signature of an Intent Capsule. */
  verifyIntentCapsule(capsule: IntentCapsule): boolean {
    return this.intents.verify(capsule);
  }

  /** Decide on one tool call without running it. */
  evaluate(tool: string, args: unknown, { sessionId }: Ctx): ToolDecision {
    let risk = riskOf(this.policy, tool);
    const only = paramsOf(this.policy, tool);
    const checked = only && args && typeof args === 'object' ? Object.fromEntries(Object.entries(args).filter(([k]) => only.includes(k))) : args;
    const params = this.prov.params(sessionId, checked);
    if (only && only.length > 0 && params.length === 0 && risk !== 'low') {
      params.push({ path: only.join(','), value: '(missing)', origin: 'unknown' });
    }
    const allParams = this.prov.params(sessionId, args);
    // sensitive data the user did not supply, leaving through an egress tool, counts as high risk (a recipient address alone is not sensitive)
    const leaks = risk === 'medium' && params.some((p) => p.origin !== 'user' && detect(p.value).some((f) => f.type !== 'EMAIL'));
    if (leaks) risk = 'high';
    const worst = worstOrigin(params.map((p) => p.origin));
    const allowed = allowedOf(this.policy, tool);
    const outside = allowed && params.find((p) => !isListed(allowed, p.value));
    // arguments outside `params` (an email body) are not traced for routing, but sensitive data the user never typed still needs a person
    const carried = Boolean(
      only &&
        riskOf(this.policy, tool) !== 'low' &&
        allParams.some((p) => detect(p.value).some((f) => f.type !== 'EMAIL' && this.prov.originOf(sessionId, p.value.slice(f.start, f.end)).origin !== 'user')),
    );

    const { capsule, tampered } = this.intents.getVerified(sessionId);
    const toolEffect = effectOf(this.policy, tool);
    const intentDrift = Boolean(capsule && toolEffect !== 'read' && !capsule.allowedEffects.includes(toolEffect));
    const toolChaining = this.taintedSessions.has(sessionId) && (toolEffect === 'external' || toolEffect === 'financial');

    let { action, ruleId } = tampered && toolEffect !== 'read'
      ? { action: 'block' as const, ruleId: 'intent-tampered' }
      : outside
        ? { action: 'block' as const, ruleId: 'tool-allowlist' }
        : decide(this.policy, { tool, risk, effect: toolEffect, worst, toolChaining, intentDrift, sensitivePayload: carried });
    if (carried && action === 'allow') ({ action, ruleId } = { action: 'ask', ruleId: 'sensitive-content' });
    if (intentDrift && action === 'allow') {
      action = 'ask';
      ruleId = 'intent-drift';
    }

    const bad = params.find((p) => p.origin === worst && worst !== 'user');
    const why = ruleId === 'intent-tampered'
      ? 'phát hiện Intent Capsule bị sửa đổi trái phép (sai chữ ký HMAC-SHA256).'
      : ruleId === 'lethal-trifecta-block'
      ? `phát hiện Lethal Trifecta (đọc nguồn ngoài rồi nối chuỗi "${tool}" mang dữ liệu nhạy cảm ra đích không tin cậy${bad?.source ? `: ${bad.source}` : ''}).`
      : ruleId === 'sensitive-content'
        ? 'nội dung gửi đi chứa dữ liệu nhạy cảm mà người dùng không nhập.'
        : ruleId === 'intent-drift'
          ? `hành động "${tool}" (${toolEffect}) lệch khỏi mục tiêu ban đầu ("${capsule?.declaredIntent}").`
          : outside
            ? `giá trị "${short(outside.value)}" của tham số "${outside.path}" không nằm trong danh sách đích được phép của tool này.`
            : !bad
              ? 'mọi tham số đều xuất phát từ lời người dùng.'
              : bad.origin === 'untrusted'
                ? `tham số "${bad.path}" = "${short(bad.value)}" chỉ xuất hiện trong nội dung không tin cậy (${bad.source}).`
                : `không xác định được nguồn của tham số "${bad.path}" = "${short(bad.value)}".`;
    const verb = { allow: 'Cho phép', ask: 'Cần duyệt', block: 'Chặn' }[action];
    const argsHash = hashToolArgs(tool, args);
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
      bodyLeak: carried,
      ...(capsule ? { userPrompt: capsule.userPrompt, allowedEffects: capsule.allowedEffects } : {}),
      argsHash,
      previewParams,
      reason: `${verb}: Agent gọi "${tool}" (rủi ro ${RISK_VI[risk]}); ${why}${leaks ? ' Tham số chứa dữ liệu nhạy cảm nên được coi là rủi ro cao.' : ''}${intentDrift && ruleId !== 'intent-drift' ? ' Hành động lệch mục tiêu ban đầu.' : ''}${params.length ? ` Tham số: ${params.map((p) => `${p.path}="${short(p.value)}"`).join(', ')}.` : ''} [rule: ${ruleId}]`,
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
        const n = (this.calls.get(sessionId) ?? 0) + 1;
        this.calls.set(sessionId, n);
        if (this.policy.maxCalls && n > this.policy.maxCalls && d.action === 'allow') d = { ...d, action: 'ask', ruleId: 'rate-limit', reason: `Cần duyệt: phiên này đã gọi ${n} lần tool, vượt giới hạn ${this.policy.maxCalls}. ${d.reason}` };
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
    this.prov.clear(sessionId);
    this.calls.delete(sessionId);
    this.intents.clear(sessionId);
    this.taintedSessions.delete(sessionId);
    this.secretRuns.delete(sessionId);
  }
}

export class ShieldBlockedError extends Error {
  constructor(message: string, public decision?: ToolDecision) {
    super(message);
    this.name = 'ShieldBlockedError';
  }
}
