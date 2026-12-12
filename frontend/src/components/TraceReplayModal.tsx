import { useEffect, useState } from 'react';
import { getRunRequest } from '@/api-requests/playground.requests';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { cn } from '@/lib/utils';
import Timeline, { storyEvents } from '@/pages/Playground/Timeline';
import type { Run } from '@/types/playground';

const STEP_INTERVAL_MS = 700;

export default function TraceReplayModal({ runId, onClose }: { runId: string; onClose: () => void }) {
  const [run, setRun] = useState<Run | null>(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    let live = true;
    setRun(null);
    setError('');
    setPlaying(false);
    setVisibleCount(0);
    getRunRequest(runId)
      .then((r) => {
        if (!live) return;
        setRun(r);
        setVisibleCount(storyEvents(r.events).length);
      })
      .catch(() => {
        if (live) setError('Không tải được trace của lượt chạy này.');
      });
    return () => { live = false; };
  }, [runId, reloadKey]);

  const story = run ? storyEvents(run.events) : [];
  const total = story.length;

  useEffect(() => {
    if (!playing || !total) return;
    if (visibleCount >= total) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setVisibleCount((prev) => {
        const next = Math.min(total, prev + 1);
        if (next >= total) setPlaying(false);
        return next;
      });
    }, STEP_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [playing, visibleCount, total]);

  const togglePlay = () => {
    if (!total) return;
    if (playing) {
      setPlaying(false);
      return;
    }
    setVisibleCount((prev) => (prev >= total || prev < 1 ? 1 : prev));
    setPlaying(true);
  };

  return (
    <Modal title={`Phát lại trace · #${runId.slice(0, 8)}`} onClose={onClose} wide>
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/30 bg-red/5 p-4 text-sm text-red">
          <span>{error}</span>
          <Button size="md" variant="outline" onClick={() => setReloadKey((k) => k + 1)}>Thử lại</Button>
        </div>
      ) : !run ? (
        <div className="space-y-3 py-2" aria-busy="true">
          <div className="h-12 animate-pulse rounded-xl bg-ink/5" />
          <div className="h-24 animate-pulse rounded-xl bg-ink/5" />
          <div className="h-24 animate-pulse rounded-xl bg-ink/5" />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-cream/60 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn('rounded-full px-2.5 py-0.5 font-mono font-semibold', run.shieldOn ? 'bg-blue/15 text-blue' : 'bg-red/15 text-red')}>
                {run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
              </span>
              <span className="font-mono font-medium tabular-nums text-ink">
                {`Bước ${Math.min(visibleCount, total)}/${total}`}
              </span>
              {run.createdAt && (
                <time dateTime={run.createdAt} className="font-mono text-sub">
                  {new Date(run.createdAt).toLocaleString('vi-VN')}
                </time>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button size="md" className="px-2.5 py-1 text-xs" onClick={togglePlay} disabled={total === 0}>
                {playing ? 'Tạm dừng' : 'Phát lại từng bước'}
              </Button>
              <Button size="md" variant="outline" className="px-2.5 py-1 text-xs" disabled={total === 0 || visibleCount <= 1} onClick={() => { setPlaying(false); setVisibleCount((c) => Math.max(1, c - 1)); }}>
                ← Trước
              </Button>
              <Button size="md" variant="outline" className="px-2.5 py-1 text-xs" disabled={total === 0 || visibleCount >= total} onClick={() => { setPlaying(false); setVisibleCount((c) => Math.min(total, c + 1)); }}>
                Sau →
              </Button>
              <Button size="md" variant="outline" className="px-2.5 py-1 text-xs" disabled={total === 0 || visibleCount >= total} onClick={() => { setPlaying(false); setVisibleCount(total); }}>
                Xem tất cả
              </Button>
            </div>
          </div>

          <div className="max-h-[min(52vh,calc(100dvh-16rem))] overflow-y-auto pr-1">
            <Timeline run={run} shown={visibleCount} />
          </div>
        </div>
      )}

      <div className="mt-5 flex justify-end border-t border-line pt-4">
        <Button size="md" variant="outline" onClick={onClose}>Đóng</Button>
      </div>
    </Modal>
  );
}
