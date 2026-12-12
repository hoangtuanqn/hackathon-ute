import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

/** Copies `text`; if the browser refuses, says so instead of pretending. */
export default function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState('idle'), 2000);
    } catch {
      setState('failed');
    }
  };

  return (
    <span className="inline-flex shrink-0 items-center gap-2">
      {state === 'failed' && <span role="alert" className="text-xs text-red">Không sao chép được, hãy chọn và copy thủ công.</span>}
      <button
        type="button"
        onClick={() => void copy()}
        className={cn('rounded-lg border px-3 py-1 text-xs font-semibold transition-colors', state === 'copied' ? 'border-emerald-300 bg-emerald-100 text-emerald-800' : 'border-line bg-paper text-ink hover:border-ink')}
      >
        {state === 'copied' ? 'Đã sao chép' : 'Sao chép'}
      </button>
    </span>
  );
}
