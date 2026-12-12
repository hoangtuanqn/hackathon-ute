// A tool call that Shield answers "ask" waits here until the presenter clicks Approve or Reject.
const waiting = new Map<string, (ok: boolean) => void>();

export const APPROVAL_TIMEOUT_MS = 55_000;

/** Resolves true only on an explicit approval; silence is a rejection. */
export function waitApproval(id: string, ms = APPROVAL_TIMEOUT_MS): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = (ok: boolean) => {
      clearTimeout(timer);
      waiting.delete(id);
      resolve(ok);
    };
    const timer = setTimeout(() => settle(false), ms);
    waiting.set(id, settle);
  });
}

/** false when nothing is waiting under this id (already decided or expired). */
export function decide(id: string, ok: boolean): boolean {
  const settle = waiting.get(id);
  settle?.(ok);
  return Boolean(settle);
}
