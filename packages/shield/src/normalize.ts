const INVISIBLE = /[​-‏⁠﻿­]/;

export interface Normalized {
  text: string;
  /** map[i] = index in the original string that text[i] came from */
  map: number[];
}

/** NFKC (full-width digits etc.) and drop zero-width chars, keeping a position map back to the source. */
export function normalize(src: string): Normalized {
  let text = '';
  const map: number[] = [];
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (INVISIBLE.test(ch)) continue;
    for (const c of ch.normalize('NFKC')) {
      text += c;
      map.push(i);
    }
  }
  return { text, map };
}

/** Lowercase, strip Vietnamese diacritics: "Căn cước" -> "can cuoc". For matching only. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
}
