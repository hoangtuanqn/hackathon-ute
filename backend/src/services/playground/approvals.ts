// shortcut: pending approvals live in process memory (lost on restart, single instance); move to Redis/DB if the demo must survive restarts
const pending = new Map<string, { runId: string; argsHash?: string; resolve: (ok: boolean) => void; timer: NodeJS.Timeout }>();

export const APPROVAL_TIMEOUT_MS = 55_000; // below the shield's own 60s so we answer first

export interface SettleOptions {
  runId?: string;
  argsHash?: string;
}

function expire(eventId: string) {
  const p = pending.get(eventId);
  if (!p) return;
  clearTimeout(p.timer);
  pending.delete(eventId);
  p.resolve(false);
}

/** Resolves true/false when someone decides; false on timeout. */
export function waitApproval(eventId: string, runId: string, argsHash?: string): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => expire(eventId), APPROVAL_TIMEOUT_MS);
    pending.set(eventId, { runId, ...(argsHash ? { argsHash } : {}), resolve, timer });
  });
}

/** Returns false if there is no such pending approval (already decided, expired, wrong run, or mismatched argsHash). */
export function settle(eventId: string, ok: boolean, opts?: string | SettleOptions): boolean {
  const p = pending.get(eventId);
  const { runId, argsHash } = typeof opts === 'string' ? { runId: opts } : (opts ?? {});
  if (!p || (runId && p.runId !== runId)) return false;
  if (p.argsHash) {
    if (ok && argsHash !== p.argsHash) return false;
    if (!ok && argsHash !== undefined && argsHash !== p.argsHash) return false;
  }
  clearTimeout(p.timer);
  pending.delete(eventId);
  p.resolve(ok);
  return true;
}
