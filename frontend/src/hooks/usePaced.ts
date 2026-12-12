import { useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

/** Counts up to `total` one step at a time, so an audience can follow events that arrive all at once. Restarts when `key` changes. */
export function usePaced(total: number, key: string | undefined, ms = 900) {
  const reduced = useReducedMotion();
  const [state, setState] = useState({ key, n: 0 });
  const n = state.key === key ? state.n : 0;

  useEffect(() => {
    if (n >= total) return;
    const t = window.setTimeout(() => setState({ key, n: n + 1 }), n ? ms : 150);
    return () => window.clearTimeout(t);
  }, [n, total, key, ms]);

  return reduced ? total : Math.min(n, total);
}
