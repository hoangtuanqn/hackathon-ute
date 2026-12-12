// One Shield per conversation of a customer. Only the account that created a session can reach it.
import { randomBytes } from 'node:crypto';
import { Shield, type ShieldOptions } from '@bithawk/shield';
import type { ToolsPolicy } from '../rules/requests/shield.request.js';
import { AppError } from '../utils/appError.js';
import { aiService } from './ai.service.js';

interface Session { userId: string; shield: Shield; expiresAt: number; chars: number }

// the AI server is down or too slow: a customer relies on the answer being fully masked, so refuse instead
const refuse = (detector: NonNullable<ShieldOptions['detector']>): ShieldOptions['detector'] => async (text) => {
  try {
    return await detector(text);
  } catch (err) {
    console.error('PII detector failed', err);
    throw new AppError(503, 'Sensitive data detection is temporarily unavailable. Nothing was returned; retry later.');
  }
};

// shortcut: in memory, one instance; move to Redis to scale out
// every stored text is rescanned on each tool check, so its size bounds both memory and CPU
export function createShieldSessions({
  ttlMs = 3_600_000,
  max = 100,
  sessionChars = 1_000_000,
  accountChars = 10_000_000,
  now = Date.now,
  detector,
  classifyIntent,
}: {
  ttlMs?: number;
  max?: number;
  sessionChars?: number;
  accountChars?: number;
  now?: () => number;
  detector?: ShieldOptions['detector'];
  classifyIntent?: ShieldOptions['classifyIntent'];
} = {}) {
  const sessions = new Map<string, Session>();

  const own = (userId: string, id: string) => {
    const s = sessions.get(id);
    if (!s || s.userId !== userId || s.expiresAt <= now()) throw new AppError(404, 'Session not found or expired. Create a new session.');
    return s;
  };

  return {
    create(userId: string, tools: ToolsPolicy = {}, { generalize = false }: { generalize?: boolean } = {}) {
      let open = 0;
      for (const [id, s] of sessions) {
        if (s.expiresAt <= now()) sessions.delete(id);
        else if (s.userId === userId) open++;
      }
      if (open >= max) throw new AppError(429, `At most ${max} open sessions. Delete some first.`);
      const id = `sess_${randomBytes(16).toString('hex')}`;
      const expiresAt = now() + ttlMs;
      // the session owns the lifetime: tokens must not die while it is still in use
      sessions.set(id, {
        userId,
        shield: new Shield({
          policy: { tools },
          vaultTtlMs: Infinity,
          generalize,
          ...(detector && { detector: refuse(detector), onDetectorFailure: 'block' }),
          ...(classifyIntent && { classifyIntent }),
        }),
        expiresAt,
        chars: 0,
      });
      return { id, expiresAt: new Date(expiresAt) };
    },
    /** Using a session keeps it alive. `chars` is how much new text the session is about to keep. */
    get(userId: string, id: string, chars = 0) {
      const s = own(userId, id);
      if (chars) {
        let total = 0;
        for (const x of sessions.values()) if (x.userId === userId && x.expiresAt > now()) total += x.chars;
        if (s.chars + chars > sessionChars) throw new AppError(413, 'Session is full. Create a new session.');
        if (total + chars > accountChars) throw new AppError(413, 'Your open sessions hold too much text. Delete some first.');
        s.chars += chars;
      }
      s.expiresAt = now() + ttlMs;
      return s.shield;
    },
    remove(userId: string, id: string) {
      own(userId, id);
      sessions.delete(id);
    },
  };
}

// names, addresses, account numbers and order codes come from the model in our AI server
export const shieldSessions = createShieldSessions({
  detector: (text) => aiService.detectPii(text, 'local'),
  classifyIntent: (maskedPrompt) => aiService.classifyIntent(maskedPrompt),
});
