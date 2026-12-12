// One Shield per conversation of a customer. Only the account that created a session can reach it.
import { randomBytes } from 'node:crypto';
import { Shield } from '@bithawk/shield';
import type { ToolsPolicy } from '../rules/requests/shield.request.js';
import { AppError } from '../utils/appError.js';

interface Session { userId: string; shield: Shield; expiresAt: number }

// shortcut: in memory, one instance; move to Redis to scale out
export function createShieldSessions({ ttlMs = 3_600_000, max = 100, now = Date.now }: { ttlMs?: number; max?: number; now?: () => number } = {}) {
  const sessions = new Map<string, Session>();

  const own = (userId: string, id: string) => {
    const s = sessions.get(id);
    if (!s || s.userId !== userId || s.expiresAt <= now()) throw new AppError(404, 'Session not found or expired. Create a new session.');
    return s;
  };

  return {
    create(userId: string, tools: ToolsPolicy = {}) {
      let open = 0;
      for (const [id, s] of sessions) {
        if (s.expiresAt <= now()) sessions.delete(id);
        else if (s.userId === userId) open++;
      }
      if (open >= max) throw new AppError(429, `At most ${max} open sessions. Delete some first.`);
      const id = `sess_${randomBytes(16).toString('hex')}`;
      const expiresAt = now() + ttlMs;
      sessions.set(id, { userId, shield: new Shield({ policy: { tools } }), expiresAt });
      return { id, expiresAt: new Date(expiresAt) };
    },
    /** Using a session keeps it alive. */
    get(userId: string, id: string) {
      const s = own(userId, id);
      s.expiresAt = now() + ttlMs;
      return s.shield;
    },
    remove(userId: string, id: string) {
      own(userId, id);
      sessions.delete(id);
    },
  };
}

export const shieldSessions = createShieldSessions();
