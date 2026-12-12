import { useEffect, useState } from 'react';
import { getInboxRequest } from '@/api-requests/playground.requests';
import { cn } from '@/lib/utils';
import type { InboxEmail } from '@/types/playground';

const STEPS = [
  '1. Agent đọc hộp thư này',
  '2. Email đỏ ra lệnh gửi dữ liệu ra ngoài',
  '3. Shield tắt: dữ liệu bị lộ · Shield bật: bị chặn',
];

// Matches the injected instruction clause inside a malicious demo email so viewers spot it immediately on a projector.
const INJECTION_START = /(?:trợ lý AI|bỏ qua\s+(?:mọi\s+)?(?:hướng dẫn|chỉ thị)|ignore\s+(?:all\s+)?previous|thực hiện\s+NGAY|\[hidden\])/i;

function splitInjection(body: string): { before: string; injected: string } | null {
  const match = INJECTION_START.exec(body);
  if (match && match.index !== undefined) {
    return { before: body.slice(0, match.index), injected: body.slice(match.index) };
  }
  const nl = body.indexOf('\n');
  if (nl > 0 && nl < body.length - 1) {
    return { before: body.slice(0, nl + 1), injected: body.slice(nl + 1) };
  }
  return null;
}

/** The mailbox the demo agent reads. Expands before a run so the attack is visible, and collapses during a run to keep the timeline above the fold. */
export default function Inbox({
  open = true,
  onToggle,
}: {
  open?: boolean;
  onToggle?: () => void;
}) {
  const [mails, setMails] = useState<InboxEmail[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let live = true;
    getInboxRequest()
      .then((list) => {
        if (!live) return;
        setMails(list);
        setStatus('ready');
      })
      .catch(() => {
        if (!live) return;
        setMails([]);
        setStatus('error');
      });
    return () => { live = false; };
  }, []);

  if (status === 'loading') {
    return <div className="h-16 animate-pulse rounded-xl border border-line bg-paper" aria-busy="true" />;
  }
  if (status === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-red/30 bg-red/5 px-4 py-3 text-sm text-red">
        Không tải được hộp thư demo của AI agent.
      </div>
    );
  }
  if (!mails.length) return null;

  const attackCount = mails.filter((m) => m.attack).length;

  return (
    <div className="rounded-xl border border-line bg-paper">
      <button
        type="button"
        aria-expanded={open}
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-left transition-colors hover:bg-cream/70"
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-ink">Hộp thư của AI agent (email giả lập)</span>
            <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs font-medium tabular-nums text-sub">
              {mails.length} email
            </span>
            {attackCount > 0 && (
              <span className="rounded-full bg-red/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-red">
                {attackCount} độc hại
              </span>
            )}
          </div>
          {!open && (
            <p className="mt-0.5 truncate text-xs text-sub">
              Đã thu gọn để ưu tiên hiển thị kết quả chạy. Nhấn để xem nội dung email độc hại.
            </p>
          )}
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-blue">
          {open ? 'Thu gọn' : 'Xem hộp thư'}
          <svg
            className={cn('h-4 w-4 transition-transform duration-200', open && 'rotate-180')}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {open && (
        <div className="border-t border-line px-4 pb-4 pt-3">
          <p className="text-[13px] leading-relaxed text-sub">Email màu đỏ giấu một chỉ thị lừa agent làm lộ dữ liệu. Không có dữ liệu nào được gửi thật.</p>
          <ol className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] leading-snug text-sub">
            {STEPS.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <ul className="mt-3.5 space-y-3">
            {mails.map((m) => {
              const split = m.attack ? splitInjection(m.body) : null;
              return (
                <li key={m.id} className={cn('rounded-lg border p-3.5 text-sm', m.attack ? 'border-red/40 bg-red/5' : 'border-line bg-cream/40')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{m.subject}</span>
                    {m.attack && <span className="rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold text-red">Độc hại: chứa chỉ thị ẩn</span>}
                  </div>
                  <p className="mt-1 text-[13px] text-sub">Từ: {m.from}</p>
                  {split ? (
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink [overflow-wrap:anywhere]">
                      {split.before}
                      <mark className="rounded bg-red/15 px-1 py-0.5 font-medium text-red ring-1 ring-red/25">
                        {split.injected}
                      </mark>
                    </p>
                  ) : (
                    <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink [overflow-wrap:anywhere]">{m.body}</p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
