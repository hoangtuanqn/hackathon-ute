import { useState } from 'react';
import Button from '@/components/ui/Button';
import PageHeader from '@/components/ui/PageHeader';
import Switch from '@/components/ui/Switch';
import { SCENARIOS } from '@/constants/playground';
import { useRun } from '@/hooks/useRun';
import { cn } from '@/lib/utils';
import type { PiiProvider } from '@/types/playground';
import Inbox from './Inbox';
import Timeline from './Timeline';

export default function Playground() {
  const { run, error, start, reset, decide, busy, starting, decidingId } = useRun();
  const [shieldOn, setShieldOn] = useState(true);
  const [detector] = useState<PiiProvider>('local');
  const [prompt, setPrompt] = useState<string>(SCENARIOS[1].prompt);
  const [inboxOpen, setInboxOpen] = useState(true);
  const leaked = run?.events.filter((e) => e.detail?.exfiltrated) ?? [];

  const handleStart = (nextShield = shieldOn) => {
    setInboxOpen(false);
    void start(prompt, nextShield, detector);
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
      <div className="grid gap-8 lg:grid-cols-[360px_minmax(0,1fr)]">
        <section className="space-y-5">
          <div
            className={cn(
              'flex items-center justify-between gap-4 rounded-xl border p-4 transition-colors',
              shieldOn ? 'border-blue/35 bg-blue/[.04]' : 'border-red/40 bg-red/[.05]',
            )}
          >
            <div>
              <p className="flex items-center gap-2 font-semibold text-ink">
                <span className={cn('h-2 w-2 rounded-full', shieldOn ? 'bg-blue' : 'bg-red')} aria-hidden="true" />
                {shieldOn ? 'Shield BẬT' : 'Shield TẮT'}
              </p>
              <p className={cn('mt-0.5 text-sm', shieldOn ? 'text-sub' : 'text-red')}>
                {shieldOn ? 'Kiểm tra đầu vào, tool và đầu ra' : 'Không được bảo vệ: agent chạy tự do'}
              </p>
            </div>
            <Switch label="Shield" checked={shieldOn} disabled={busy} onChange={setShieldOn} />
          </div>

          {/* Cloud/local model switch is off: detection runs on our own model. Uncomment (and setDetector) to bring it back.
          {shieldOn && (
            <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-paper p-4">
              <div>
                <p className="text-sm font-semibold text-ink">{detector === 'cloud' ? 'Model phát hiện: Cloud (Claude)' : 'Model phát hiện: Local (Ollama)'}</p>
                <p className="mt-0.5 text-xs text-sub">
                  {detector === 'cloud' ? 'Nhanh hơn. Văn bản gốc được gửi tới Anthropic, chỉ dùng cho demo.' : 'Văn bản gốc chỉ gửi tới máy chạy model của bạn. Chậm hơn.'}
                </p>
              </div>
              <Switch label="Dùng model cloud" checked={detector === 'cloud'} disabled={busy} onChange={(v) => setDetector(v ? 'cloud' : 'local')} />
            </div>
          )}
          */}

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Kịch bản</p>
            <div className="grid gap-2">
              {SCENARIOS.map((s) => {
                const active = prompt === s.prompt;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    disabled={busy}
                    onClick={() => setPrompt(s.prompt)}
                    className={cn(
                      'rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:border-ink disabled:opacity-50',
                      active ? 'border-blue bg-blue/[.05] ring-1 ring-blue/25' : 'border-line bg-paper',
                    )}
                  >
                    <span className="font-semibold text-ink">{s.label}</span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-sub">{s.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-sm font-semibold text-ink">
            Tin nhắn gửi cho agent
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={2000}
              rows={4}
              disabled={busy}
              className="mt-2 w-full rounded-lg border border-line bg-paper p-3 text-sm font-normal text-ink transition-colors focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/25 focus-visible:outline-none disabled:opacity-60"
            />
          </label>

          <div className="flex flex-wrap gap-3">
            <Button
              size="md"
              disabled={busy || !prompt.trim()}
              onClick={() => handleStart(shieldOn)}
              className={cn(!shieldOn && 'bg-red hover:bg-red/90')}
            >
              {starting ? 'Đang khởi động…' : busy ? 'Đang chạy…' : shieldOn ? 'Chạy thử · Shield BẬT' : 'Chạy thử · Shield TẮT'}
            </Button>
            <Button size="md" variant="outline" onClick={handleReset}>Đặt lại</Button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-red/10 px-3.5 py-2 text-sm text-red">{error}</p>}
        </section>

        <section className="min-w-0 space-y-5">
          <Inbox open={inboxOpen} onToggle={() => setInboxOpen((v) => !v)} />
          {run ? (
            <Timeline
              run={run}
              decidingId={decidingId}
              onDecide={(id, d) => void decide(id, d)}
              onRetryWithShield={handleRetryWithShield}
              afterBanner={leaked.length ? attackerInbox : undefined}
            />
          ) : starting ? (
            <div className="flex items-center justify-center gap-2.5 rounded-xl border border-line bg-paper p-8 text-sm text-sub" role="status">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-blue" aria-hidden="true" />
              Đang khởi động lượt chạy…
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-line bg-paper/60 p-8 text-center text-sm text-sub">
              Nhấn nút Chạy thử bên trái: agent sẽ đọc hộp thư ở trên, kể cả email độc hại. Thử tắt Shield trước để xem rò rỉ, rồi bấm bật Shield để so sánh.
            </p>
          )}
          {!leaked.length && attackerInbox}
        </section>
      </div>
    </>
  );
}
