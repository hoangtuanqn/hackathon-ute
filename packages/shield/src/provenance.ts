import { fold, normalize } from './normalize.js';
import type { Origin } from './policy.js';

const key = (s: string) => fold(normalize(s).text);
// granting trust ignores case only: folding accents would let a lookalike domain (cómpany) pass as the real one
const exact = (s: string) => normalize(s).text.normalize('NFC').toLowerCase().trim();

/** Is this value one of the listed destinations? "@company.com" (or "company.com") admits one address at exactly that domain; anything else must be equal. */
export function isListed(list: string[], value: string): boolean {
  const v = exact(value);
  const domain = /^[^\s@,;<>"?]+@([^\s@,;<>"?/]+)$/.exec(v)?.[1];
  return list.some((entry) => {
    const e = exact(entry);
    return e.length > 0 && (v === e || domain === e.replace(/^@/, ''));
  });
}

// a match inside a longer token is not the value: "500" in "5001" or "1.500.000", "x@a.com" in "x@a.com.evil.test"
function hasWhole(text: string, value: string): boolean {
  const v = value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}]|[\\p{L}\\p{N}][.@_+\\-]|\\p{N},)${v}(?![\\p{L}\\p{N}]|[.@_+\\-][\\p{L}\\p{N}]|,\\p{N})`, 'u').test(text);
}

interface Ctx { trusted: string[]; untrusted: { source: string; text: string }[]; canaries: Set<string> }

export interface ParamOrigin { path: string; value: string; origin: Origin; source?: string }

/** Remembers where each piece of context in a session came from, per source (never the whole session). */
export class Provenance {
  private sessions = new Map<string, Ctx>();
  constructor(private allowlist: string[]) {}

  ctx(id: string): Ctx {
    let c = this.sessions.get(id);
    if (!c) this.sessions.set(id, (c = { trusted: [], untrusted: [], canaries: new Set() }));
    return c;
  }
  addTrusted(id: string, text: string) { this.ctx(id).trusted.push(exact(text)); }
  // tags are stripped so a value split by markup still matches
  addUntrusted(id: string, source: string, text: string) { this.ctx(id).untrusted.push({ source, text: key(text.replace(/<[^>]{0,500}>/g, ' ')) }); }

  /** Where did this value come from? Trust needs the whole value as typed; any substring of outside content, accents ignored, counts against it. */
  originOf(id: string, value: string): { origin: Origin; source?: string } {
    const v = key(value);
    if (isListed(this.allowlist, value)) return { origin: 'user' };
    if (!v.length) return { origin: 'unknown' };
    const c = this.ctx(id);
    if (c.trusted.some((t) => hasWhole(t, exact(value)))) return { origin: 'user' };
    const u = c.untrusted.find((x) => x.text.includes(v));
    return u ? { origin: 'untrusted', source: u.source } : { origin: 'unknown' };
  }

  params(id: string, args: unknown): ParamOrigin[] {
    const out: ParamOrigin[] = [];
    const walk = (v: unknown, path: string, depth: number) => {
      if (depth > 6) {
        out.push({ path: path || '(nested)', value: '[depth-exceeded]', origin: 'unknown' });
        return;
      }
      if (typeof v === 'string' || typeof v === 'number') out.push({ path, value: String(v), ...this.originOf(id, String(v)) });
      else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, depth + 1));
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k, depth + 1);
    };
    walk(args, '', 0);
    return out;
  }

  clear(id: string) {
    this.sessions.delete(id);
  }
}
