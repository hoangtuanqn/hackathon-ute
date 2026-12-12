// shortcut: pending approvals live in process memory (lost on restart, single instance); move to Redis/DB if the demo must survive restarts
const pending = new Map<string, { runId: string; resolve: (ok: boolean) => void; timer: NodeJS.Timeout }>();

export const APPROVAL_TIMEOUT_MS = 55_000; // below the shield's own 60s so we answer first

/** Resolves true/false when someone decides; false on timeout. */
export function waitApproval(eventId: string, runId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => settle(eventId, false), APPROVAL_TIMEOUT_MS);
    pending.set(eventId, { runId, resolve, timer });
  });
}

/** Returns false if there is no such pending approval (already decided, expired, or another run). */
export function settle(eventId: string, ok: boolean, runId?: string): boolean {
  const p = pending.get(eventId);
  if (!p || (runId && p.runId !== runId)) return false;
  clearTimeout(p.timer);
  pending.delete(eventId);
  p.resolve(ok);
  return true;
}
