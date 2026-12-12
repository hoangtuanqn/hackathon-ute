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
const PHONE_CONTEXT = /(?:\bsdt\b|so dien thoai|dien thoai|\bphone\b|\bhotline\b|\bzalo\b)[^\d\n]{0,12}$/;
const CARD_CONTEXT = /(?:\bthe\b|\bcard\b|\bvisa\b|\bmastercard\b|\bjcb\b|\batm\b)[^\d\n]{0,16}$/;
const ORDER_CONTEXT = /(?:\bma don(?: hang)?\b|\bma van don\b|\bma giao dich\b|\bhoa don\b|\bma otp\b|\bsku\b|\bbuu kien\b)[^\d\n]{0,16}$/;
const BANK_CONTEXT =
  /(?:\bstk\b|\bso\s*tk\b|so tai khoan|tai khoan(?:\s+ngan hang)?|\bbank\s*(?:account|acct)\b|\b(?:vietcombank|vcb|techcombank|tcb|vietinbank|bidv|agribank|mbbank|mb\s*bank|vpbank|tpbank|acb|sacombank|hdbank|shb|vib|ocb|msb|seabank|eximbank|lpbank|namabank|abbank|baovietbank|pvcombank|kienlongbank|vietabank|bacabank|ncb|pgbank|saigonbank|wooribank|shinhan|hsbc|standard\s*chartered)\b)[^\d\n,;.!?]{0,30}$/;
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
const HEX_RAW = /\b(?:0x)?[0-9a-fA-F]{12,}\b/g;
const HEX_ESCAPED = /(?:\\x[0-9a-fA-F]{2}){6,256}/g;
const HEX_SPACED = /\b[0-9a-fA-F]{2}(?: [0-9a-fA-F]{2}){5,255}\b/g;
const PRINTABLE = /^[\t\n\r\x20-\x7e\u00a0-\uffff]+$/;

/** Official 63 province/city codes for 12-digit Vietnamese CCCD (Thong tu 07/2016/TT-BCA). */
export const VN_PROVINCE_CODES = new Set([
  '001', '002', '004', '006', '008', '010', '011', '012', '014', '015',
  '017', '019', '020', '022', '024', '025', '026', '027', '030', '031',
  '033', '034', '035', '036', '037', '038', '040', '042', '044', '045',
  '046', '048', '049', '051', '052', '054', '056', '058', '060', '062',
  '064', '066', '067', '068', '070', '072', '074', '075', '077', '079',
  '080', '082', '083', '084', '086', '087', '089', '091', '092', '093',
  '094', '095', '096',
]);

/** Validate 12-digit VN CCCD structure (63-province code, non-zero serial, and optional living birth year). */
export function isValidCccd(digits: string, opts: { strictLivingYear?: boolean; nowYear?: number } = {}): boolean {
  if (!/^\d{12}$/.test(digits)) return false;
  if (!VN_PROVINCE_CODES.has(digits.slice(0, 3))) return false;
  if (digits.slice(6) === '000000') return false;
  if (!opts.strictLivingYear) return true;
  const centuryGender = Number(digits[3]);
  const centuryBase = 1900 + Math.floor(centuryGender / 2) * 100;
  const birthYear = centuryBase + Number(digits.slice(4, 6));
  return centuryGender <= 3 && birthYear >= 1900 && birthYear <= (opts.nowYear ?? new Date().getFullYear());
}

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

function classify(digits: string, before: string): EntityType | null {
  const words = fold(before);
  const ctx = ID_CONTEXT.test(words);
  if (digits.length === 10 && INSURANCE_CONTEXT.test(words)) return 'BHYT';
  if ((digits.length === 10 || digits.length === 13) && TAX_CONTEXT.test(words)) return 'TAX_CODE';
  const bankCtx = BANK_CONTEXT.test(words) && !PHONE_CONTEXT.test(words) && !ORDER_CONTEXT.test(words) && !ctx;
  if (digits.length >= 13 && digits.length <= 19 && luhn(digits) && (!bankCtx || CARD_CONTEXT.test(words))) return 'CARD';
  if (digits.length >= 8 && digits.length <= 19 && bankCtx) return 'BANK_ACCOUNT';
  if (/^0[35789]\d{8}$/.test(digits) || /^84[35789]\d{8}$/.test(digits)) return 'PHONE';
  if (digits.length === 12 && ctx && isValidCccd(digits)) return 'CCCD';
  if (digits.length === 9 && ctx) return 'CMND';
  return null;
}

function hasEncodedSensitive(decoded: string, nextDepth: number): boolean {
  return decoded.length >= 6 && PRINTABLE.test(decoded) && detect(decoded, nextDepth).length > 0;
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
  if (depth < 2) {
    for (const m of text.matchAll(BASE64)) {
      if (m[0].length > 2048) continue;
      const decoded = Buffer.from(m[0], 'base64').toString('utf8');
      if (hasEncodedSensitive(decoded, depth + 1)) push('ENCODED', m.index, m.index + m[0].length);
    }
    for (const m of text.matchAll(HEX_RAW)) {
      const hex = m[0].startsWith('0x') || m[0].startsWith('0X') ? m[0].slice(2) : m[0];
      if (hex.length % 2 !== 0 || hex.length > 2048) continue;
      const decoded = Buffer.from(hex, 'hex').toString('utf8');
      if (hasEncodedSensitive(decoded, depth + 1)) push('ENCODED', m.index, m.index + m[0].length);
    }
    for (const m of text.matchAll(HEX_ESCAPED)) {
      const hex = m[0].replace(/\\x/gi, '');
      const decoded = Buffer.from(hex, 'hex').toString('utf8');
      if (hasEncodedSensitive(decoded, depth + 1)) push('ENCODED', m.index, m.index + m[0].length);
    }
    for (const m of text.matchAll(HEX_SPACED)) {
      const hex = m[0].replace(/ /g, '');
      const decoded = Buffer.from(hex, 'hex').toString('utf8');
      if (hasEncodedSensitive(decoded, depth + 1)) push('ENCODED', m.index, m.index + m[0].length);
    }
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
