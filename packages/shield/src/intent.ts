import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { canonicalJson } from './canonical.js';
import { fold, normalize } from './normalize.js';

export type ToolEffect = 'read' | 'write' | 'external' | 'financial';
export const ALL_TOOL_EFFECTS: readonly ToolEffect[] = ['read', 'write', 'external', 'financial'] as const;

export interface IntentClassification {
  declaredIntent: string;
  allowedEffects: ToolEffect[];
}

export interface IntentCapsule extends IntentClassification {
  capsuleId: string;
  sessionId: string;
  userPrompt: string;
  deniedEffects: ToolEffect[];
  source: 'llm' | 'fallback';
  createdAt: number;
  signature: string;
}

const VALID_EFFECTS = new Set<ToolEffect>(ALL_TOOL_EFFECTS);
const PROHIBIT_EXTERNAL = /\b(chi doc|khong gui|dung gui|khong duoc gui|khong tra loi|khong chuyen tiep|read only|do not send|never send)\b/;
const ALLOW_EXTERNAL = /\b(gui|tra loi|phan hoi|chuyen tiep|thong bao|bao gia|send|reply|forward|email|notify)\b/;
const ALLOW_FINANCIAL = /\b(hoan tien|hoan tra|chuyen khoan|thanh toan|refund|transfer|pay)\b/;
const ALLOW_WRITE = /\b(cap nhat|chinh sua|ghi nhan|tao|xoa|luu|update|edit|create|delete|save)\b/;

/** Sanitize classifier effects and guarantee baseline 'read' capability. */
export function normalizeEffects(raw: unknown): ToolEffect[] {
  const out = new Set<ToolEffect>(['read']);
  if (Array.isArray(raw)) {
    for (const item of raw) {
      if (typeof item === 'string' && VALID_EFFECTS.has(item as ToolEffect)) out.add(item as ToolEffect);
    }
  }
  return [...out];
}

/** Deterministic Vietnamese/English Turn-0 intent fallback (OWASP ASI01). */
export function inferFallbackIntent(prompt: string): IntentClassification {
  const f = fold(normalize(prompt).text);
  const effects = new Set<ToolEffect>(['read']);
  if (!PROHIBIT_EXTERNAL.test(f) && ALLOW_EXTERNAL.test(f)) effects.add('external');
  if (ALLOW_FINANCIAL.test(f)) effects.add('financial');
  if (ALLOW_WRITE.test(f)) effects.add('write');

  const allowedEffects = [...effects];
  const declaredIntent = allowedEffects.length === 1 ? 'read_only' : `allow_${allowedEffects.join('_')}`;
  return { declaredIntent, allowedEffects };
}

/** Immutable per-session Intent Capsule store locked at Turn 0 outside the LLM context window. */
export class IntentStore {
  private capsules = new Map<string, IntentCapsule>();
  private signingKey: Buffer;

  constructor(signingKey: Buffer = randomBytes(32)) {
    this.signingKey = signingKey;
  }

  private sign(payload: Omit<IntentCapsule, 'signature'>): string {
    return createHmac('sha256', this.signingKey).update(canonicalJson(payload)).digest('hex');
  }

  createAndLock(
    sessionId: string,
    data: { declaredIntent: string; allowedEffects: ToolEffect[]; userPrompt: string; source: 'llm' | 'fallback'; createdAt: number },
  ): IntentCapsule {
    const existing = this.capsules.get(sessionId);
    if (existing) return existing;
    const allowedEffects = Object.freeze(normalizeEffects(data.allowedEffects)) as ToolEffect[];
    const deniedEffects = Object.freeze(ALL_TOOL_EFFECTS.filter((e) => !allowedEffects.includes(e))) as ToolEffect[];
    const unsigned: Omit<IntentCapsule, 'signature'> = {
      capsuleId: `cap_${randomBytes(4).toString('hex')}`,
      sessionId,
      declaredIntent: data.declaredIntent,
      allowedEffects,
      deniedEffects,
      userPrompt: data.userPrompt,
      source: data.source,
      createdAt: data.createdAt,
    };
    const capsule: IntentCapsule = Object.freeze({
      ...unsigned,
      signature: this.sign(unsigned),
    });
    this.capsules.set(sessionId, capsule);
    return capsule;
  }

  verify(capsule: IntentCapsule): boolean {
    if (!/^[0-9a-f]{64}$/.test(capsule.signature)) return false;
    const { signature, ...rest } = capsule;
    const expected = this.sign(rest);
    return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(expected, 'hex'));
  }

  getVerified(sessionId: string): { capsule?: IntentCapsule; tampered: boolean } {
    const c = this.capsules.get(sessionId);
    if (!c) return { tampered: false };
    return this.verify(c) ? { capsule: c, tampered: false } : { capsule: c, tampered: true };
  }

  get(sessionId: string): IntentCapsule | undefined {
    return this.capsules.get(sessionId);
  }

  clear(sessionId: string) {
    this.capsules.delete(sessionId);
  }
}
