const INVISIBLE_RE = /[\u200B-\u200F\u2060\uFEFF\u00AD\uFE00-\uFE0F\u{E0000}-\u{E007F}]/gu;

const isInvisibleCodePoint = (cp: number): boolean =>
  (cp >= 0x200b && cp <= 0x200f) ||
  cp === 0x2060 ||
  cp === 0xfeff ||
  cp === 0x00ad ||
  (cp >= 0xfe00 && cp <= 0xfe0f) ||
  (cp >= 0xe0000 && cp <= 0xe007f);

export interface Normalized {
  text: string;
  /** map[i] = index in the original string that text[i] came from */
  map: number[];
}

/** Strip zero-width, variation selector, and Unicode tag-block characters (OWASP LLM01). */
export function stripInvisible(src: string): string {
  return src.replace(INVISIBLE_RE, '');
}

/** NFKC (full-width digits etc.) and drop invisible chars, keeping a position map back to the source. */
export function normalize(src: string): Normalized {
  let text = '';
  const map: number[] = [];
  for (let i = 0; i < src.length; ) {
    const cp = src.codePointAt(i)!;
    const step = cp > 0xffff ? 2 : 1;
    if (isInvisibleCodePoint(cp)) {
      i += step;
      continue;
    }
    const ch = src.slice(i, i + step);
    for (const c of ch.normalize('NFKC')) {
      text += c;
      map.push(i);
    }
    i += step;
  }
  return { text, map };
}

/** Lowercase, strip Vietnamese diacritics: "Căn cước" -> "can cuoc". For matching only. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
}
