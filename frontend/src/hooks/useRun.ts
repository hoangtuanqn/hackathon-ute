import { useCallback, useEffect, useRef, useState } from 'react';
import { createRunRequest, decideRequest, getRunRequest } from '@/api-requests/playground.requests';
import { fetchAccount } from '@/features/account/accountSlice';
import { useAppDispatch } from '@/hooks/useRedux';
import type { PiiProvider, Run, RunOptions } from '@/types/playground';
import { errorMessage } from '@/utils/apiError';

const POLL_MS = 1000;

/** Starts a playground run and polls it until it finishes. */
export function useRun() {
  const dispatch = useAppDispatch();
  const [run, setRun] = useState<Run | null>(null);
  const [starting, setStarting] = useState(false);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gen = useRef(0); // bumped on reset/unmount so a late response cannot revive an old run
  const runIdRef = useRef<string | null>(null);

  const stop = useCallback(() => {
    gen.current++;
    clearTimeout(timer.current);
  }, []);
  useEffect(() => stop, [stop]);

  const poll = useCallback(function poll(id: string, g: number) {
    getRunRequest(id)
      .then((r) => {
        if (g !== gen.current) return;
        setRun(r);
        if (r.status === 'running' || r.status === 'waiting_approval') {
          timer.current = setTimeout(() => poll(id, g), POLL_MS);
        }
      })
      .catch((e: unknown) => {
        if (g === gen.current) setError(errorMessage(e));
      });
  }, []);

  const start = useCallback(async (prompt: string, shieldOn: boolean, detector: PiiProvider, opts?: RunOptions) => {
    stop();
    setError('');
    setRun(null);
    setStarting(true);
    setDecidingId(null);
    runIdRef.current = null;
    const g = gen.current;
    try {
      const id = await createRunRequest(prompt, shieldOn, detector, opts);
      if (g !== gen.current) return;
      runIdRef.current = id;
      void dispatch(fetchAccount());
      poll(id, g);
    } catch (e) {
      if (g === gen.current) setError(errorMessage(e));
    } finally {
      if (g === gen.current) setStarting(false);
    }
  }, [dispatch, poll, stop]);

  const reset = useCallback(() => {
    stop();
    runIdRef.current = null;
    setRun(null);
    setStarting(false);
    setDecidingId(null);
    setError('');
  }, [stop]);

  const decide = useCallback(async (eventId: string, d: 'approve' | 'reject', argsHash?: string) => {
    const g = gen.current;
    setDecidingId(eventId);
    setError('');
    try {
      await decideRequest(eventId, d, argsHash);
      if (g !== gen.current) return;
      if (runIdRef.current) {
        clearTimeout(timer.current);
        poll(runIdRef.current, g);
      }
    } catch (e) {
      if (g === gen.current) setError(errorMessage(e));
    } finally {
      if (g === gen.current) setDecidingId(null);
    }
  }, [poll]);

  const busy = starting || run?.status === 'running' || run?.status === 'waiting_approval';
  return { run, error, start, reset, decide, busy, starting, decidingId };
}
