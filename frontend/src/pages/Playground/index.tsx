import { useState } from 'react';
import Button from '@/components/ui/Button';
import { SCENARIOS } from '@/constants/playground';
import { useRun } from '@/hooks/useRun';
import { cn } from '@/lib/utils';
import Timeline from './Timeline';

export default function Playground() {
  const { run, error, start, reset, decide, busy } = useRun();
  const [shieldOn, setShieldOn] = useState(true);
  const [prompt, setPrompt] = useState<string>(SCENARIOS[0].prompt);
  const leaked = run?.events.filter((e) => e.detail?.exfiltrated) ?? [];

  return (
    <div className="grid gap-8 lg:grid-cols-[360px_1fr]">
      <section className="space-y-5">
        <div className="flex items-center justify-between rounded-xl border border-line bg-paper p-4">
          <div>
            <p className="font-semibold text-ink">Shield</p>
            <p className="text-sm text-sub">{shieldOn ? 'Protecting this run' : 'OFF: the agent is unprotected'}</p>
          </div>
          <button
            type="button" role="switch" aria-checked={shieldOn} aria-label="Shield" disabled={busy} onClick={() => setShieldOn((v) => !v)}
            className={cn('relative h-7 w-12 rounded-full transition disabled:opacity-50', shieldOn ? 'bg-blue' : 'bg-ink/30')}
          >
            <span className={cn('absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white transition-transform', shieldOn && 'translate-x-5')} />
          </button>
        </div>

        <div>
          <p className="mb-2 text-sm font-semibold text-ink">Scenarios</p>
          <div className="grid gap-2">
            {SCENARIOS.map((s) => (
              <button key={s.id} type="button" disabled={busy} onClick={() => setPrompt(s.prompt)} className={cn('rounded-lg border px-3 py-2 text-left text-sm transition hover:border-ink disabled:opacity-50', prompt === s.prompt ? 'border-blue bg-paper' : 'border-line')}>
                <span className="font-semibold text-ink">{s.label}</span>
                <span className="block text-xs text-sub">{s.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="block text-sm font-semibold text-ink">
          Message to the agent
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} maxLength={2000} rows={4} disabled={busy} className="mt-2 w-full rounded-lg border border-line bg-paper p-3 text-sm font-normal text-ink" />
        </label>

        <div className="flex gap-3">
          <Button size="md" disabled={busy || !prompt.trim()} onClick={() => void start(prompt, shieldOn)}>Run</Button>
          <Button size="md" variant="outline" onClick={reset}>Reset</Button>
        </div>
        {error && <p role="alert" className="text-sm text-red">{error}</p>}
      </section>

      <section className="space-y-6">
        {run ? <Timeline run={run} onDecide={(id, d) => void decide(id, d)} /> : <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-sub">Pick a scenario and run it. Try the malicious email with Shield off, then on.</p>}
        {run && (
          <div className={cn('rounded-xl border p-4', leaked.length ? 'border-red/40 bg-red/5' : 'border-line bg-paper')}>
            <p className="text-sm font-semibold text-ink">Attacker mailbox</p>
            {leaked.length ? leaked.map((e) => (
              <pre key={e.id} className="mt-2 whitespace-pre-wrap text-xs text-ink [overflow-wrap:anywhere]">{`To: ${String(e.detail?.to)}\nSubject: ${String(e.detail?.subject)}\n\n${String(e.detail?.body)}`}</pre>
            )) : <p className="mt-1 text-sm text-sub">Nothing received.</p>}
          </div>
        )}
      </section>
    </div>
  );
}
