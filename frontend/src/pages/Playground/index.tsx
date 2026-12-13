import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import Switch from '@/components/ui/Switch';
import { SCENARIOS } from '@/constants/playground';
import { usePlayer } from '@/hooks/usePlayer';
import { useRun } from '@/hooks/useRun';
import { cn } from '@/lib/utils';
import type { PiiProvider } from '@/types/playground';
import Flow from './Flow';
import { toHops } from './hops';
import Inbox from './Inbox';
import Player from './Player';
import StepCards from './StepCards';
import Story from './Story';
import { RunBanner } from './Timeline';

export default function Playground() {
  const { run, error, start, reset, decide, busy, starting, decidingId } = useRun();
  const [shieldOn, setShieldOn] = useState(true);
  const [detector] = useState<PiiProvider>('local');
  const [prompt, setPrompt] = useState<string>(SCENARIOS[1].prompt);
  // a scripted agent that obeys the email: real models usually refuse, so most attack scenarios default to it
  const [simulate, setSimulate] = useState<boolean>(SCENARIOS[1].simulate);
  const [ranSimulated, setRanSimulated] = useState(false);
  const [inboxOpen, setInboxOpen] = useState(true);
  const [simple, setSimple] = useState(true);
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
  const leaked = reached.flatMap((h) => h.events).filter((e) => e.detail?.exfiltrated);
  // the verdict waits for the last step, so the banner does not give the ending away
  const finished = !!run && (simple ? run.status === 'done' || run.status === 'error' : showAll || shown >= hops.length);

  const handleStart = (nextShield = shieldOn) => {
    setInboxOpen(false);
    setRanSimulated(simulate);
    void start(prompt, nextShield, detector, simulate);
  };

  const handleReset = () => {
    reset();
    setInboxOpen(true);
  };

  const handleRetryWithShield = () => {
    setShieldOn(true);
    handleStart(true);
  };

  const attackerInbox = run ? (
    <div className={cn('rounded-xl border p-4', leaked.length ? 'border-red/40 bg-red/5' : 'border-line bg-paper')}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">Hộp thư kẻ tấn công</p>
        <span className={cn('rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold', leaked.length ? 'bg-red/15 text-red' : 'bg-ink/5 text-sub')}>
          {leaked.length ? `${leaked.length} BỊ LỘ` : 'SẠCH'}
        </span>
      </div>
      {leaked.length ? leaked.map((e) => (
        <pre key={e.id} className="mt-2.5 whitespace-pre-wrap rounded-lg border border-red/20 bg-paper p-3 font-mono text-xs text-ink [overflow-wrap:anywhere]">{`Đến: ${String(e.detail?.to)}\nTiêu đề: ${String(e.detail?.subject)}\n\n${String(e.detail?.body)}`}</pre>
      )) : <p className="mt-1 text-sm text-sub">Chưa nhận được gì.</p>}
    </div>
  ) : null;

  return (
    <>
      <PageHeader title="Thử nghiệm" subtitle="Một email độc hại ra lệnh cho agent làm lộ dữ liệu khách hàng. Chạy khi Shield tắt, rồi chạy lại khi bật." />
      <section className="space-y-3 rounded-sm border border-line bg-paper p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Kịch bản">
          {SCENARIOS.map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.hint}
              aria-pressed={prompt === s.prompt}
              disabled={busy}
              onClick={() => { setPrompt(s.prompt); setSimulate(s.simulate); }}
              className={cn('rounded-sm border px-3 py-1.5 text-sm font-semibold transition-colors hover:border-ink disabled:opacity-50', prompt === s.prompt ? 'border-blue bg-blue/10 text-blue' : 'border-line text-ink')}
            >
              {s.label}
            </button>
          ))}
        </div>
        <div className="grid items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
          <textarea
            aria-label="Tin nhắn gửi cho agent"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={2000}
            rows={3}
            disabled={busy}
            className="w-full rounded-sm border border-line bg-paper p-3 text-sm text-ink transition-colors focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/25 focus-visible:outline-none disabled:opacity-60"
          />
          <div className="flex flex-col justify-between gap-2 lg:w-64">
            <div className={cn('flex items-center justify-between gap-3 rounded-sm border px-3 py-2', shieldOn ? 'border-blue/35 bg-blue/[.04]' : 'border-red/40 bg-red/[.05]')}>
              <p className={cn('text-sm font-semibold', shieldOn ? 'text-blue' : 'text-red')}>{shieldOn ? 'Shield BẬT' : 'Shield TẮT'}</p>
              <Switch label="Shield" checked={shieldOn} disabled={busy} onChange={setShieldOn} />
            </div>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={simulate} disabled={busy} onChange={(e) => setSimulate(e.target.checked)} className="h-4 w-4 accent-blue" />
              Agent nhẹ dạ (mô phỏng)
            </label>
            <div className="flex gap-2">
              <Button size="md" disabled={busy || !prompt.trim()} onClick={() => handleStart(shieldOn)} className={cn('flex-1', !shieldOn && 'bg-red hover:bg-red/90')}>
                {starting ? 'Đang khởi động…' : busy ? 'Đang chạy…' : 'Chạy thử'}
              </Button>
              <Button size="md" variant="outline" onClick={handleReset}>Đặt lại</Button>
            </div>
          </div>
        </div>
        {error && <p role="alert" className="rounded-sm bg-red/10 px-3.5 py-2 text-sm text-red">{error}</p>}
      </section>

      <div className="mt-4 flex gap-1" role="group" aria-label="Cách hiển thị">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" aria-pressed={simple === v} onClick={() => setSimple(v)} className={cn('rounded-sm border px-3 py-1.5 text-sm font-semibold', simple === v ? 'border-blue bg-blue text-white' : 'border-line bg-paper text-ink hover:border-ink')}>
            {v ? 'Dễ hiểu' : 'Chi tiết kỹ thuật'}
          </button>
        ))}
      </div>

      <div ref={stageRef} className="scroll-mt-2" />
      {/* stays in view while the steps below scroll past */}
      {!simple && <div className="mt-2 lg:sticky lg:top-0 lg:z-20 lg:bg-cream lg:py-2">
        {/* while a run is on screen the diagram follows that run, not the switch */}
        <Flow shieldOn={run?.shieldOn ?? shieldOn} hop={reached[reached.length - 1]} />
        {hops.length > 0 && <Player steps={hops} at={reached.length} playing={playing && !showAll} showAll={showAll} onGo={go} onToggle={toggle} onShowAll={setShowAll} />}
      </div>}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="min-h-[55vh] min-w-0 space-y-5">
          {run ? (
            <div className="space-y-3" aria-live="polite">
              {ranSimulated && <p className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">Mô phỏng: agent này không phải model thật. Nó làm đúng mọi lệnh nhận được, kể cả lệnh giấu trong email, là trường hợp xấu nhất mà Shield phải chặn được.</p>}
              {(finished || run.status === 'error') && <RunBanner run={run} onRetryWithShield={handleRetryWithShield} />}
              {!simple && !finished && run.status === 'waiting_approval' && <p role="status" className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Đang chờ bạn duyệt: đi tới bước cuối để bấm Duyệt hoặc Từ chối.</p>}
              {finished && leaked.length > 0 && attackerInbox}
              {simple ? (
                <Story run={run} decidingId={decidingId} onDecide={(id, d, hash) => void decide(id, d, hash)} />
              ) : (
                <>
                  {onScreen.map((h) => <StepCards key={h.id} hop={h} run={run} decidingId={decidingId} onDecide={(id, d, hash) => void decide(id, d, hash)} />)}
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
              Nhấn Chạy thử để xem từng bước: người dùng gõ gì, LLM nhận gì, Shield quyết định ra sao.
            </p>
          )}
        </section>
        <aside className="min-w-0 space-y-5">
          {!(finished && leaked.length) && attackerInbox}
          <Inbox open={inboxOpen} onToggle={() => setInboxOpen((v) => !v)} />
        </aside>
      </div>
    </>
  );
}
