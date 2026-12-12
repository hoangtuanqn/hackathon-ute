// soft hyphen, zero-width and bidi marks, word joiner, BOM, variation selectors, and the Unicode tag block (used to smuggle hidden instructions)
const INVISIBLE_SRC = '[\\u00AD\\u200B-\\u200F\\u2060\\uFEFF\\uFE00-\\uFE0F\\u{E0000}-\\u{E007F}]';
const INVISIBLE = new RegExp(INVISIBLE_SRC, 'u');
const INVISIBLE_ALL = new RegExp(INVISIBLE_SRC, 'gu');

/** Remove invisible characters. Run on anything that goes to the model or to a person. Emoji lose their variation selector (a heart may show as text style). */
export const stripInvisible = (s: string) => s.replace(INVISIBLE_ALL, '');
export const countInvisible = (s: string) => (s.match(INVISIBLE_ALL) ?? []).length;
/** Make invisible characters visible, e.g. U+E0041, so a reviewer can see what a value really contains. */
export const showInvisible = (s: string) => s.replace(INVISIBLE_ALL, (c) => `⟨U+${c.codePointAt(0)!.toString(16).toUpperCase()}⟩`);

export interface Normalized {
  text: string;
  /** map[i] = index in the original string that text[i] came from */
  map: number[];
}

/** NFKC (full-width digits etc.) and drop zero-width chars, keeping a position map back to the source. */
export function normalize(src: string): Normalized {
  let text = '';
  const map: number[] = [];
  let i = 0;
  for (const ch of src) {
    if (!INVISIBLE.test(ch)) {
      for (const c of ch.normalize('NFKC')) {
        text += c;
        // one entry per UTF-16 unit, since `text` is indexed in units: an emoji is two, and one entry would shift every later offset
        for (let k = 0; k < c.length; k++) map.push(i + Math.min(k, ch.length - 1));
      }
    }
    i += ch.length; // offsets stay in UTF-16 units, the same as string indexes
  }
  return { text, map };
}

/** Lowercase, strip Vietnamese diacritics: "Căn cước" -> "can cuoc". For matching only. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
}
