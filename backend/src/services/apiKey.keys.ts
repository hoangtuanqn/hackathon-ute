import { createHash, randomBytes } from 'node:crypto';

const PREFIX = 'sk-bh-';

export const hashApiKey = (key: string) => createHash('sha256').update(key).digest('hex');

export function generateKey() {
  const random = randomBytes(32).toString('base64url');
  const key = PREFIX + random;
  return { key, keyHash: hashApiKey(key), hint: `${PREFIX}${random.slice(0, 3)}…${random.slice(-4)}` };
}

export const keyUsable = (k: { status: string; expiresAt: Date | null }, now = new Date()) => k.status === 'active' && (k.expiresAt === null || k.expiresAt > now);
