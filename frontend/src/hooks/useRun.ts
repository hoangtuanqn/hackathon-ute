import { useCallback, useEffect, useRef, useState } from 'react';
import { createRunRequest, decideRequest, getRunRequest } from '@/api-requests/playground.requests';
import type { Run } from '@/types/playground';

const POLL_MS = 1000;
const errText = (e: unknown) => (e instanceof Error ? e.message : 'Request failed');

/** Starts a playground run and polls it until it finishes. */
export function useRun() {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gen = useRef(0); // bumped on reset/unmount so a late response cannot revive an old run

  const stop = useCallback(() => { gen.current++; clearTimeout(timer.current); }, []);
  useEffect(() => stop, [stop]);

  const poll = useCallback(function poll(id: string, g: number) {
    getRunRequest(id)
      .then((r) => {
        if (g !== gen.current) return;
        setRun(r);
        if (r.status === 'running' || r.status === 'waiting_approval') timer.current = setTimeout(() => poll(id, g), POLL_MS);
      })
      .catch((e: unknown) => g === gen.current && setError(errText(e)));
  }, []);

  const start = useCallback(async (prompt: string, shieldOn: boolean) => {
    stop();
    setError('');
    setRun(null);
    const g = gen.current;
    try {
      poll(await createRunRequest(prompt, shieldOn), g);
    } catch (e) {
      setError(errText(e));
    }
  }, [poll, stop]);

  const reset = useCallback(() => { stop(); setRun(null); setError(''); }, [stop]);
  const decide = useCallback((eventId: string, d: 'approve' | 'reject') => decideRequest(eventId, d).catch((e: unknown) => setError(errText(e))), []);

  return { run, error, start, reset, decide, busy: run?.status === 'running' || run?.status === 'waiting_approval' };
}
