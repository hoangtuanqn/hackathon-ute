import { useCallback, useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

const STEP_MS = 2500; // long enough to read a card out loud

/** Walks through `total` steps, by itself or by hand. Starts over when `key` changes. */
export function usePlayer(total: number, key: string | undefined, active = true) {
  const reduced = useReducedMotion();
  const fresh = { key, at: 1, playing: !reduced };
  const [state, setState] = useState(fresh);
  const { at: stored, playing } = state.key === key ? state : fresh;
  const at = Math.min(stored, total);

  const go = useCallback((n: number, play = false) => setState({ key, at: Math.max(1, Math.min(n, total)), playing: play }), [key, total]);

  useEffect(() => {
    if (!active || !playing || at >= total) return;
    const t = window.setTimeout(() => setState({ key, at: at + 1, playing: true }), STEP_MS);
    return () => window.clearTimeout(t);
  }, [active, playing, at, total, key]);

  // arrow keys and presentation clickers, unless the person is typing or viewing all steps
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      const step = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
      if (!step || !total) return;
      e.preventDefault();
      go(at + step);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [active, at, total, go]);

  const toggle = () => (playing && at < total ? go(at) : go(at >= total ? 1 : at + 1, true));
  return { at, playing: playing && at < total, go, toggle };
}
