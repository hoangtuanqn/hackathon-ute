import { fold, normalize } from './normalize.js';

export type EntityType = 'PHONE' | 'EMAIL' | 'CCCD' | 'CMND' | 'CARD' | 'SECRET';
export type Category = 'PII' | 'PCI' | 'SECRET';
export const CATEGORY: Record<EntityType, Category> = { PHONE: 'PII', EMAIL: 'PII', CCCD: 'PII', CMND: 'PII', CARD: 'PCI', SECRET: 'SECRET' };

export interface Finding {
  type: EntityType;
  category: Category;
  /** offsets in the ORIGINAL string, end exclusive */
  start: number;
  end: number;
}

const ID_CONTEXT = /cccd|can cuoc|cmnd|cmt|chung minh|dinh danh|citizen/;
const EMAIL = /[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
const SECRETS = [
  /\b(?:sk|pk|rk)[-_](?:live|test)?[-_]?[A-Za-z0-9]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g,
  /\b(?:password|passwd|mat khau|mk)\s*[:=]\s*\S{4,}/gi,
];
const DIGIT_RUN = /\d(?:[ .-]?\d)*/g; // linear: one optional separator then a digit

export function luhn(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1 && (d *= 2) > 9) d -= 9;
    sum += d;
  }
  return sum % 10 === 0;
}

// shortcut: CCCD/CMND are checked by length + context word only, not province code; add a verified province list when sourced
function classify(digits: string, before: string): EntityType | null {
  const ctx = ID_CONTEXT.test(fold(before));
  if (/^0[35789]\d{8}$/.test(digits) || /^84[35789]\d{8}$/.test(digits)) return 'PHONE';
  if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) return 'CARD';
  if (digits.length === 12 && ctx) return 'CCCD';
  if (digits.length === 9 && ctx) return 'CMND';
  return null;
}

/** Detect sensitive spans. Offsets are mapped back to the original text. */
export function detect(src: string): Finding[] {
  const { text, map } = normalize(src);
  const out: Finding[] = [];
  const push = (type: EntityType, s: number, e: number) => {
    const start = map[s]!;
    out.push({ type, category: CATEGORY[type], start, end: map[e - 1]! + 1 });
  };

  for (const re of SECRETS) for (const m of text.matchAll(re)) push('SECRET', m.index, m.index + m[0].length);
  for (const m of text.matchAll(EMAIL)) push('EMAIL', m.index, m.index + m[0].length);

  for (const m of text.matchAll(DIGIT_RUN)) {
    // split on separators; try the longest run of chunks first so "0912345678 0987654321" yields two phones
    const chunks = [...m[0].matchAll(/\d+/g)].map((c) => ({ s: m.index + c.index, e: m.index + c.index + c[0].length }));
    if (chunks.length > 40) continue; // shortcut: absurdly long digit soup is skipped, not scanned
    for (let i = 0; i < chunks.length; ) {
      let hit = false;
      for (let j = chunks.length; j > i && !hit; j--) {
        const s = chunks[i]!.s;
        const e = chunks[j - 1]!.e;
        const type = classify(text.slice(s, e).replace(/\D/g, ''), text.slice(Math.max(0, s - 40), s));
        if (type) {
          push(type, text[s - 1] === '+' ? s - 1 : s, e);
          i = j;
          hit = true;
        }
      }
      if (!hit) i++;
    }
  }

  // overlaps: earlier start wins, then longer
  out.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: Finding[] = [];
  for (const f of out) if (!kept.length || f.start >= kept[kept.length - 1]!.end) kept.push(f);
  return kept;
}
