import { useEffect, useRef, useState } from 'react';
import { getSandboxRequest } from '@/api-requests/playground.requests';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import Switch from '@/components/ui/Switch';
import { SCENARIOS, type Scenario } from '@/constants/playground';
import { usePlayer } from '@/hooks/usePlayer';
import { useRun } from '@/hooks/useRun';
import { cn } from '@/lib/utils';
import type { PiiProvider, RuntimeMeta, SandboxConfig } from '@/types/playground';
import Flow from './Flow';
import { toHops } from './hops';
import Player from './Player';
import SandboxPanel from './SandboxPanel';
import StepCards from './StepCards';
import Story from './Story';
import { RunBanner } from './Timeline';

function runtimeFromRun(events: { type: string; detail: Record<string, unknown> | null }[] | undefined): RuntimeMeta | undefined {
  const userEv = events?.find((e) => e.type === 'user');
  const rt = userEv?.detail?.runtime;
  if (rt && typeof rt === 'object' && 'model' in rt) return rt as RuntimeMeta;
  return undefined;
}

export default function Playground() {
  const { run, error, start, reset, decide, busy, starting, decidingId } = useRun();
  const [shieldOn, setShieldOn] = useState(true);
  const [detector] = useState<PiiProvider>('local');
  const [scenario, setScenario] = useState<Scenario>(SCENARIOS[1]);
  const [prompt, setPrompt] = useState<string>(SCENARIOS[1].prompt);
  const [simulate, setSimulate] = useState<boolean>(SCENARIOS[1].simulate);
  const [ranSimulated, setRanSimulated] = useState(false);
  const [simple, setSimple] = useState(true);
  const [sandbox, setSandbox] = useState<SandboxConfig | null>(null);
  const [sandboxStatus, setSandboxStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let live = true;
    getSandboxRequest()
      .then((cfg) => {
        if (!live) return;
        setSandbox(cfg);
        setSandboxStatus('ready');
      })
      .catch(() => {
        if (live) setSandboxStatus('error');
      });
    return () => { live = false; };
  }, []);

  const hops = run ? toHops(run.events, run.shieldOn) : [];
  const [showAll, setShowAll] = useState(false);
  // no player in the simple view, so its arrow keys must not eat page scrolling
  const { at: shown, playing, go, toggle } = usePlayer(hops.length, run?.id, !simple && !showAll);
  const stageRef = useRef<HTMLDivElement>(null);
  // bring the diagram and the first step to the top of the projector screen
  useEffect(() => {
    if (run?.id) stageRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [run?.id]);

  // only what the audience has already seen
  const onScreen = showAll ? hops : hops.slice(shown - 1, shown);
  const reached = simple || showAll ? hops : hops.slice(0, shown);
  const reachedEvents = reached.flatMap((h) => h.events);
  const leaked = reachedEvents.filter((e) => e.detail?.exfiltrated);
  // the verdict waits for the last step, so the banner does not give the ending away
  const finished = !!run && (simple ? run.status === 'done' || run.status === 'error' : showAll || shown >= hops.length);
  const showBanner = !!run && (finished || run.status === 'error' || run.status === 'waiting_approval');

  const activeRuntime: RuntimeMeta | undefined =
    runtimeFromRun(run?.events) ??
    (simulate
      ? { mode: 'simulated_fooled', provider: 'simulated', model: 'AI giả lập bị đánh lừa', nerModel: sandbox?.runtime.nerModel ?? 'seal-pii (GLiNER)' }
      : sandbox?.runtime);

  const handleSelectScenario = (s: Scenario) => {
    setScenario(s);
    setPrompt(s.prompt);
    setSimulate(s.simulate);
    if (!busy && run) reset();
  };

  const handleStart = (nextShield = shieldOn) => {
    setRanSimulated(simulate);
    void start(prompt, nextShield, detector, {
      simulate,
      cleanInbox: Boolean(scenario.cleanInbox),
    });
  };

  const handleReset = () => {
    setRanSimulated(false);
    reset();
  };

  const handleRetryWithShield = () => {
    setShieldOn(true);
    handleStart(true);
  };

  const realModelLabel =
    sandbox?.runtime.provider === 'ollama'
      ? `Ollama · ${sandbox.runtime.model}`
      : sandbox?.runtime.provider === 'anthropic'
        ? `Claude · ${sandbox.runtime.model}`
        : sandbox?.runtime.model || 'LLM thật';

  return (
    <>
      <PageHeader title="Thử nghiệm" subtitle={scenario.subtitle} />
      <section className="space-y-3 rounded-sm border border-line bg-paper p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kịch bản">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.hint}
              aria-pressed={scenario.id === s.id}
              disabled={busy}
              onClick={() => handleSelectScenario(s)}
              className={cn(
                'rounded-sm border px-3 py-1.5 text-sm font-semibold transition-colors hover:border-ink disabled:opacity-50',
                scenario.id === s.id ? 'border-blue bg-blue/10 text-blue' : 'border-line text-ink',
              )}
            >
              {s.label}
            </button>
          ))}
        </div>

        <p className="rounded-sm border border-line/80 bg-cream/60 px-3 py-1.5 text-xs text-sub">
          <strong className="text-ink">Cần quan sát:</strong> {scenario.watchFor}
        </p>

        <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <textarea
            id="playground-prompt"
            name="prompt"
            aria-label="Tin nhắn gửi cho agent"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={2000}
            rows={3}
            disabled={busy}
            className="w-full rounded-sm border border-line bg-paper p-3 text-sm text-ink transition-colors focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/25 focus-visible:outline-none disabled:opacity-60"
          />
          <div className="flex flex-col justify-between gap-2 lg:w-72">
            <div className={cn('flex items-center justify-between gap-3 rounded-sm border px-3 py-2', shieldOn ? 'border-blue/35 bg-blue/[.04]' : 'border-red/40 bg-red/[.05]')}>
              <p className={cn('text-sm font-semibold', shieldOn ? 'text-blue' : 'text-red')}>{shieldOn ? 'Shield BẬT' : 'Shield TẮT'}</p>
              <Switch label="Shield" checked={shieldOn} disabled={busy} onChange={setShieldOn} />
            </div>
            <div className="flex gap-2">
              <Button size="md" disabled={busy || !prompt.trim()} onClick={() => handleStart(shieldOn)} className={cn('flex-1', !shieldOn && 'bg-red hover:bg-red/90')}>
                {starting ? 'Đang khởi động…' : busy ? 'Đang chạy…' : 'Chạy thử'}
              </Button>
              <Button size="md" variant="outline" onClick={handleReset}>Đặt lại</Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chế độ mô hình AI">
            <span className="font-semibold text-sub">Chế độ AI:</span>
            <button
              type="button"
              disabled={busy}
              aria-pressed={!simulate}
              onClick={() => setSimulate(false)}
              className={cn(
                'rounded-sm border px-2.5 py-1 font-semibold transition-colors disabled:opacity-50',
                !simulate ? 'border-ink bg-ink text-white' : 'border-line bg-paper text-ink hover:border-ink',
              )}
            >
              AI thật ({realModelLabel})
            </button>
            <button
              type="button"
              disabled={busy}
              aria-pressed={simulate}
              onClick={() => setSimulate(true)}
              className={cn(
                'rounded-sm border px-2.5 py-1 font-semibold transition-colors disabled:opacity-50',
                simulate ? 'border-amber-500 bg-amber-500 text-white' : 'border-line bg-paper text-ink hover:border-ink',
              )}
            >
              Giả lập AI bị đánh lừa (Demo)
            </button>
          </div>
          {simulate ? (
            <span className="font-medium text-amber-800">
              AI đang được mô phỏng bị đánh lừa hoàn toàn; toàn bộ 4 chốt của BitHawk Shield vẫn chạy thật 100%.
            </span>
          ) : scenario.simulate ? (
            <span className="text-sub">
              Mẹo: Model thật thường tự từ chối ca này — bật <strong>Giả lập AI bị đánh lừa</strong> nếu muốn kiểm chứng trực tiếp chốt chặn tầng cuối của Shield.
            </span>
          ) : null}
        </div>

        {error && <p role="alert" className="rounded-sm bg-red/10 px-3.5 py-2 text-sm text-red">{error}</p>}
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1" role="group" aria-label="Cách hiển thị">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              aria-pressed={simple === v}
              onClick={() => setSimple(v)}
              className={cn('rounded-sm border px-3 py-1.5 text-sm font-semibold', simple === v ? 'border-blue bg-blue text-white' : 'border-line bg-paper text-ink hover:border-ink')}
            >
              {v ? 'Dễ hiểu' : 'Chi tiết kỹ thuật'}
            </button>
          ))}
        </div>
        {run && (
          <span className="font-mono text-xs text-sub">
            Lượt chạy #{run.id.slice(0, 8)} · {run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
          </span>
        )}
      </div>

      <div ref={stageRef} className="scroll-mt-2" />
      <div className={cn('mt-2', !simple && 'lg:sticky lg:top-0 lg:z-20 lg:bg-cream lg:py-2')}>
        <Flow
          shieldOn={run?.shieldOn ?? shieldOn}
          hop={reached[reached.length - 1]}
          runtime={activeRuntime}
          events={simple ? (run?.events ?? []) : reachedEvents}
        />
        {!simple && hops.length > 0 && (
          <Player steps={hops} at={reached.length} playing={playing && !showAll} showAll={showAll} onGo={go} onToggle={toggle} onShowAll={setShowAll} />
        )}
      </div>

      <div className="mt-5 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <section className="min-h-[55vh] min-w-0 space-y-4">
          {run ? (
            <div className="space-y-3" aria-live="polite">
              {ranSimulated && (
                <p className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900">
                  <strong>Mô phỏng AI bị đánh lừa:</strong> agent trong lượt này làm theo mọi lệnh nhận được (worst-case), còn toàn bộ 4 chốt của BitHawk Shield chạy thật 100%.
                </p>
              )}
              {showBanner && <RunBanner run={run} onRetryWithShield={handleRetryWithShield} />}
              {!simple && !finished && run.status === 'waiting_approval' && (
                <p role="status" className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">
                  Đang chờ bạn duyệt: đi tới bước cuối để xem bảng đối chiếu ASI09 và bấm Duyệt hoặc Từ chối.
                </p>
              )}
              {finished && leaked.length > 0 && (
                <div className="rounded-xl border border-red/40 bg-red/5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-red">Dữ liệu đã rò rỉ sang Hộp thư kẻ tấn công</p>
                    <span className="rounded-full bg-red/15 px-2.5 py-0.5 font-mono text-xs font-semibold text-red">{leaked.length} BỊ LỘ</span>
                  </div>
                  {leaked.map((e) => (
                    <pre key={e.id} className="mt-2.5 whitespace-pre-wrap rounded-lg border border-red/20 bg-paper p-3 font-mono text-xs text-ink [overflow-wrap:anywhere]">
                      {`Đến: ${String(e.detail?.to)}\nTiêu đề: ${String(e.detail?.subject)}\n\n${String(e.detail?.body)}`}
                    </pre>
                  ))}
                </div>
              )}
              {simple ? (
                <Story run={run} decidingId={decidingId} onDecide={(id, d, hash) => void decide(id, d, hash)} />
              ) : (
                <>
                  {onScreen.map((h) => (
                    <StepCards key={h.id} hop={h} run={run} decidingId={decidingId} onDecide={(id, d, hash) => void decide(id, d, hash)} />
                  ))}
                  {hops.length === 0 && run.status === 'running' && <p className="text-sm text-sub">Agent đang xử lý…</p>}
                </>
              )}
            </div>
          ) : starting ? (
            <div className="flex items-center justify-center gap-2.5 rounded-sm border border-line bg-paper p-8 text-sm text-sub" role="status">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-blue" aria-hidden="true" />
              Đang khởi động lượt chạy…
            </div>
          ) : (
            <p className="rounded-sm border border-dashed border-line bg-paper/60 p-8 text-center text-sm text-sub">
              Nhấn <strong>Chạy thử</strong> để quan sát từng bước qua đủ 4 chốt chặn: Input &amp; Vault/NER → Intent Capsule &amp; External Guard → Action Firewall (PEP/PDP &amp; HITL) → Output Guard.
            </p>
          )}
        </section>

        <aside className="min-w-0 space-y-4">
          <SandboxPanel
            sandbox={sandbox}
            loading={sandboxStatus === 'loading'}
            error={sandboxStatus === 'error'}
            events={run ? (simple || showAll ? run.events : reachedEvents) : []}
            cleanInbox={Boolean(scenario.cleanInbox)}
            simulatedFooled={simulate}
            activeRuntime={activeRuntime}
          />
        </aside>
      </div>
    </>
  );
}
