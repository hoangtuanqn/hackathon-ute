import { fold, normalize } from './normalize.js';

export type ToolEffect = 'read' | 'write' | 'external' | 'financial';

export interface IntentClassification {
  declaredIntent: string;
  allowedEffects: ToolEffect[];
}

export interface IntentCapsule extends IntentClassification {
  userPrompt: string;
  source: 'llm' | 'fallback';
  createdAt: number;
}

const VALID_EFFECTS = new Set<ToolEffect>(['read', 'write', 'external', 'financial']);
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

  setIfAbsent(sessionId: string, capsule: IntentCapsule): IntentCapsule {
    const existing = this.capsules.get(sessionId);
    if (existing) return existing;
    this.capsules.set(sessionId, capsule);
    return capsule;
  }

  get(sessionId: string): IntentCapsule | undefined {
    return this.capsules.get(sessionId);
  }

  clear(sessionId: string) {
    this.capsules.delete(sessionId);
  }
}
