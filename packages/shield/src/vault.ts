import { normalize } from './normalize.js';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

/** user: the person typed this value themselves (protectInput). Values that only came from outside content stay false. */
interface Entry { iv: Buffer; tag: Buffer; data: Buffer; expires: number; user: boolean }

/** Per-session token vault. Values are AES-256-GCM encrypted in memory with a key that never leaves the process. */
export class Vault {
  private key = randomBytes(32);
  private salt = randomBytes(16);
  private sessions = new Map<string, { byToken: Map<string, Entry>; byHash: Map<string, string>; counts: Map<string, number>; nonce: string }>();
  constructor(private ttlMs: number) {}

  private session(id: string) {
    let s = this.sessions.get(id);
    if (!s) this.sessions.set(id, (s = { byToken: new Map(), byHash: new Map(), counts: new Map(), nonce: randomBytes(4).toString('hex') }));
    return s;
  }

  /**
   * Same value in the same session always gets the same token, e.g. <PHONE_1#a9f3c2d1>.
   * The random suffix is per session and never shown to the user, so text a person or an attacker
   * types (<PHONE_1>) can never be mistaken for a real token and unmasked.
   */
  tokenFor(sessionId: string, type: string, value: string, fromUser = false): string {
    const s = this.session(sessionId);
    const norm = normalize(value).text;
    const h = createHash('sha256').update(this.salt).update(type).update(type === 'EMAIL' ? norm.toLowerCase() : /^[\d\s.+-]+$/.test(norm) ? norm.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0') : value).digest('hex');
    const known = s.byHash.get(h);
    if (known) {
      if (fromUser) s.byToken.get(known)!.user = true; // the user typed it too, so it is theirs to see
      return known;
    }
    const n = (s.counts.get(type) ?? 0) + 1;
    s.counts.set(type, n);
    const token = `<${type}_${n}#${s.nonce}>`;
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([c.update(value, 'utf8'), c.final()]);
    s.byToken.set(token, { iv, tag: c.getAuthTag(), data, expires: Date.now() + this.ttlMs, user: fromUser });
    s.byHash.set(h, token);
    return token;
  }

  /** Replace every known token in text with its original value and count how many tokens were decrypted. */
  restoreWithCount(sessionId: string, text: string, userOnly = false): { text: string; restoredCount: number } {
    const s = this.sessions.get(sessionId);
    if (!s) return { text, restoredCount: 0 };
    let restoredCount = 0;
    const out = text.replace(/<([A-Za-z_]+)_(\d+)#([0-9a-fA-F]{8})>/g, (t, rawType: string, idx: string, rawNonce: string) => {
      const canonicalType = rawType.toUpperCase();
      const canonical = `<${canonicalType}_${idx}#${rawNonce.toLowerCase()}>`;
      const e = s.byToken.get(canonical);
      if (!e || e.expires < Date.now()) return t;
      if (userOnly && !e.user) return `[${canonicalType}]`;
      const d = createDecipheriv('aes-256-gcm', this.key, e.iv).setAuthTag(e.tag);
      restoredCount++;
      return Buffer.concat([d.update(e.data), d.final()]).toString('utf8');
    });
    return { text: out, restoredCount };
  }

  /** Replace every known token in text with its original value. Expired tokens stay as tokens. With userOnly, tokens for values the user never typed become [TYPE]. */
  restore(sessionId: string, text: string, userOnly = false): string {
    return this.restoreWithCount(sessionId, text, userOnly).text;
  }

  /** Restore tokens inside every string of a JSON-like value. Done per string, so a restored value with quotes cannot break the structure. */
  restoreDeep(sessionId: string, v: unknown, depth = 0): unknown {
    if (typeof v === 'string') return this.restore(sessionId, v);
    if (depth > 8) return v; // shortcut: deeper nesting is passed through as is
    if (Array.isArray(v)) return v.map((x) => this.restoreDeep(sessionId, x, depth + 1));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, this.restoreDeep(sessionId, x, depth + 1)]));
    return v;
  }

  clear(sessionId: string) {
    this.sessions.delete(sessionId);
  }
}
