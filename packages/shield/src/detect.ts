import { fold, normalize } from './normalize.js';

export type EntityType = 'PHONE' | 'EMAIL' | 'CCCD' | 'CMND' | 'TAX_CODE' | 'BHYT' | 'MEDICAL_FACILITY' | 'CARD' | 'SECRET' | 'ENCODED' | 'NAME' | 'ADDRESS' | 'ORDER_ID' | 'BANK_ACCOUNT';
export type Category = 'PII' | 'PCI' | 'SECRET';
export const CATEGORY: Record<EntityType, Category> = { PHONE: 'PII', EMAIL: 'PII', CCCD: 'PII', CMND: 'PII', TAX_CODE: 'PII', BHYT: 'PII', MEDICAL_FACILITY: 'PII', CARD: 'PCI', SECRET: 'SECRET', ENCODED: 'SECRET', NAME: 'PII', ADDRESS: 'PII', ORDER_ID: 'PII', BANK_ACCOUNT: 'PCI' };

export interface Finding {
  type: EntityType;
  category: Category;
  /** offsets in the ORIGINAL string, end exclusive */
  start: number;
  end: number;
}

const ID_CONTEXT = /cccd|can cuoc|cmnd|cmt|chung minh|dinh danh|citizen/;
// the number must follow the words closely: a tax code looks like a phone number or any other 10 digits
const TAX_CONTEXT = /(?:\bmst\b|ma so thue|tax (?:code|id))\D{0,20}$/;
const INSURANCE_CONTEXT = /(?:\bbhyt\b|\bbhxh\b|bao hiem (?:y te|xa hoi))\D{0,20}$/;
// health insurance card: two letters and 13 digits
const INSURANCE_CARD = /\b[A-Z]{2}[ -]?\d(?:[ -]?\d){12}(?!\d)/g;
// quantifiers are bounded (RFC: local part <= 64, label <= 63) so long runs cannot cause quadratic backtracking
const EMAIL = /[a-z0-9._%+-]{1,64}@[a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){0,8}\.[a-z]{2,24}/gi;
const SECRETS = [
  /\b(?:sk|pk|rk)[-_](?:live|test)?[-_]?[A-Za-z0-9]{16,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{8,}/g,
  /\b(?:password|passwd|mat khau|mk)\s*[:=]\s*\S{4,}/gi,
  // a connection string that carries a password
  /\b(?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|rediss?|amqps?|mssql|sqlserver|ftp):\/\/[^\s"'<>@/]{0,200}:[^\s"'<>/]{1,200}@[^\s"'<>]{1,300}/gi,
];
const DIGIT_RUN = /\d(?:[ .-]?\d)*/g; // linear: one optional separator then a digit

const WORD_DIGITS: Record<string, string> = { khong: '0', mot: '1', hai: '2', ba: '3', bon: '4', nam: '5', sau: '6', bay: '7', tam: '8', chin: '9' };
// 9+ digit words in a row ("khong chin mot hai ..."); shorter runs are ordinary prose like "ba nam sau"
const SPOKEN = /(?:\b(?:khong|mot|hai|ba|bon|nam|sau|bay|tam|chin)\b[ ,.-]{0,2}){9,}/g;
const OBFUSCATED_EMAIL = /[a-z0-9._%+-]{1,64} ?[[({]at[\])}] ?[a-z0-9-]{1,63}(?: ?(?:[[({]dot[\])}]|\.) ?[a-z0-9-]{1,63}){1,8}/g;
const BASE64 = /[A-Za-z0-9+/]{24,}={0,2}/g;
const PRINTABLE = /^[\t\n\r\x20-\x7e\u00a0-\uffff]+$/;

/** Lowercase and strip diacritics one char at a time, so offsets stay aligned with the input. */
function foldKeep(s: string): string {
  let out = '';
  for (const c of s) {
    if (c.length > 1) {
      out += c; // an emoji or other character outside the BMP takes two UTF-16 units: keep both, or every offset after it drifts
      continue;
    }
    out += c === 'đ' || c === 'Đ' ? 'd' : ((c.normalize('NFD')[0] ?? c).toLowerCase()[0] ?? c);
  }
  return out;
}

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
  const words = fold(before);
  const ctx = ID_CONTEXT.test(words);
  if (digits.length === 10 && INSURANCE_CONTEXT.test(words)) return 'BHYT';
  if ((digits.length === 10 || digits.length === 13) && TAX_CONTEXT.test(words)) return 'TAX_CODE';
  if (/^0[35789]\d{8}$/.test(digits) || /^84[35789]\d{8}$/.test(digits)) return 'PHONE';
  if (digits.length >= 13 && digits.length <= 19 && luhn(digits)) return 'CARD';
  if (digits.length === 12 && ctx) return 'CCCD';
  if (digits.length === 9 && ctx) return 'CMND';
  return null;
}

/** Detect sensitive spans. Offsets are mapped back to the original text. */
export function detect(src: string, depth = 0): Finding[] {
  const { text, map } = normalize(src);
  const out: Finding[] = [];
  const push = (type: EntityType, s: number, e: number) => {
    const start = map[s]!;
    out.push({ type, category: CATEGORY[type], start, end: map[e - 1]! + 1 });
  };

  const f = foldKeep(text);
  for (const m of f.matchAll(OBFUSCATED_EMAIL)) push('EMAIL', m.index, m.index + m[0].length);
  for (const m of f.matchAll(SPOKEN)) {
    const digits = [...m[0].matchAll(/[a-z]+/g)].map((w) => WORD_DIGITS[w[0]]).join('');
    const end = m.index + m[0].trimEnd().length;
    const type = classify(digits, f.slice(Math.max(0, m.index - 40), m.index));
    if (type) push(type, m.index, end);
  }
  if (depth === 0)
    for (const m of text.matchAll(BASE64)) {
      const decoded = Buffer.from(m[0], 'base64').toString('utf8');
      // shortcut: one level of base64 only; nested or chunked encodings are not followed
      if (decoded.length >= 8 && PRINTABLE.test(decoded) && detect(decoded, 1).length) push('ENCODED', m.index, m.index + m[0].length);
    }
  for (const re of SECRETS) for (const m of text.matchAll(re)) push('SECRET', m.index, m.index + m[0].length);
  for (const m of text.matchAll(INSURANCE_CARD)) push('BHYT', m.index, m.index + m[0].length);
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
