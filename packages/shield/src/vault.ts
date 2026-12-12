import { normalize } from './normalize.js';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

interface Entry { iv: Buffer; tag: Buffer; data: Buffer; expires: number }

/** Per-session token vault. Values are AES-256-GCM encrypted in memory with a key that never leaves the process. */
export class Vault {
  private key = randomBytes(32);
  private salt = randomBytes(16);
  private sessions = new Map<string, { byToken: Map<string, Entry>; byHash: Map<string, string>; counts: Map<string, number> }>();
  constructor(private ttlMs: number) {}

  private session(id: string) {
    let s = this.sessions.get(id);
    if (!s) this.sessions.set(id, (s = { byToken: new Map(), byHash: new Map(), counts: new Map() }));
    return s;
  }

  /** Same value in the same session always gets the same token, e.g. <PHONE_1>. */
  tokenFor(sessionId: string, type: string, value: string): string {
    const s = this.session(sessionId);
    const norm = normalize(value).text;
    const h = createHash('sha256').update(this.salt).update(type).update(type === 'EMAIL' ? norm.toLowerCase() : /^[\d\s.+-]+$/.test(norm) ? norm.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0') : value).digest('hex');
    const known = s.byHash.get(h);
    if (known) return known;
    const n = (s.counts.get(type) ?? 0) + 1;
    s.counts.set(type, n);
    const token = `<${type}_${n}>`;
    const iv = randomBytes(12);
    const c = createCipheriv('aes-256-gcm', this.key, iv);
    const data = Buffer.concat([c.update(value, 'utf8'), c.final()]);
    s.byToken.set(token, { iv, tag: c.getAuthTag(), data, expires: Date.now() + this.ttlMs });
    s.byHash.set(h, token);
    return token;
  }

  /** Replace every known token in text with its original value. Expired tokens stay as tokens. */
  restore(sessionId: string, text: string): string {
    const s = this.sessions.get(sessionId);
    if (!s) return text;
    return text.replace(/<[A-Z]+_\d+>/g, (t) => {
      const e = s.byToken.get(t);
      if (!e || e.expires < Date.now()) return t;
      const d = createDecipheriv('aes-256-gcm', this.key, e.iv).setAuthTag(e.tag);
      return Buffer.concat([d.update(e.data), d.final()]).toString('utf8');
    });
  }

  clear(sessionId: string) {
    this.sessions.delete(sessionId);
  }
}
