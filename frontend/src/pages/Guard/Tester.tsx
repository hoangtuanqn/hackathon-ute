import { useState } from 'react';
import { guardLogsRequest, tryRequest, type Attempt } from '@/api-requests/guard.requests';
import Card from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import type { GuardDemoKit, GuardLog } from '@/types/guard';
import { errorMessage } from '@/utils/apiError';

type Reply = { status: number; data: unknown };

const scenarios = (t: GuardDemoKit['tokens']): { label: string; hint: string; attempt: Attempt }[] => [
  { label: 'An xem đơn của mình', hint: 'Hợp lệ: vẫn được, nhưng dữ liệu nhạy cảm bị che', attempt: { method: 'GET', path: '/orders/1001', token: t.an } },
  { label: 'An xem đơn của Bình', hint: 'Đổi số trên URL (BOLA)', attempt: { method: 'GET', path: '/orders/1002', token: t.an } },
  { label: 'An tự sửa giá đơn', hint: 'Chèn thêm field "total" (mass assignment)', attempt: { method: 'PATCH', path: '/orders/1001', token: t.an, body: { address: '1 Đường Mới', total: 1 } } },
  { label: 'An sửa địa chỉ đơn của Bình', hint: 'Ghi vào dữ liệu người khác', attempt: { method: 'PATCH', path: '/orders/1002', token: t.an, body: { address: 'Địa chỉ của kẻ tấn công' } } },
];

function Result({ title, reply }: { title: string; reply?: Reply }) {
  return (
    <div className="min-w-0 rounded-lg border border-line bg-cream/60 p-3">
      <p className="flex items-center justify-between gap-2 text-sm font-semibold text-ink">
        {title}
        {reply && <span className={cn('rounded-full px-2 py-0.5 font-mono text-xs', reply.status < 300 ? 'bg-ink/5 text-sub' : 'bg-red/15 text-red')}>{reply.status}</span>}
      </p>
      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap font-mono text-xs text-ink [overflow-wrap:anywhere]">{reply ? JSON.stringify(reply.data, null, 2) : 'Chọn một kịch bản ở trên.'}</pre>
    </div>
  );
}

export default function Tester({ demo, apiId, apiKey }: { demo: GuardDemoKit; apiId: string; apiKey: string }) {
  const [current, setCurrent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [direct, setDirect] = useState<Reply>();
  const [guarded, setGuarded] = useState<Reply>();
  const [logs, setLogs] = useState<GuardLog[]>([]);

  const fire = async (label: string, attempt: Attempt) => {
    setCurrent(label);
    setBusy(true);
    setError('');
    setDirect(undefined);
    setGuarded(undefined);
    try {
      // guarded first: a direct write would otherwise change the data the guard is about to check
      setGuarded(await tryRequest(attempt, apiKey));
      setDirect(await tryRequest(attempt));
      setLogs(await guardLogsRequest(apiId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card title="3. Tấn công thử">
      <div className="grid gap-2 sm:grid-cols-2">
        {scenarios(demo.tokens).map((s) => (
          <button
            key={s.label}
            type="button"
            disabled={busy}
            aria-pressed={current === s.label}
            onClick={() => void fire(s.label, s.attempt)}
            className={cn('rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:border-ink disabled:opacity-50', current === s.label ? 'border-blue bg-blue/[.05]' : 'border-line bg-paper')}
          >
            <span className="font-semibold text-ink">{s.label}</span>
            <span className="mt-0.5 block text-[13px] text-sub">{s.hint}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red">{error}</p>}
      <div className="mt-4 grid gap-3 lg:grid-cols-2" aria-live="polite">
        <Result title="Gọi thẳng API (không Guard)" reply={direct} />
        <Result title="Gọi qua Guard" reply={guarded} />
      </div>
      {logs.length > 0 && (
        <ul className="mt-4 divide-y divide-line border-t border-line font-mono text-xs text-sub">
          {logs.slice(0, 8).map((l) => (
            <li key={l.id} className="flex gap-3 py-1.5">
              <span className="w-12">{l.method}</span>
              <span className="min-w-0 flex-1 truncate">{l.path}</span>
              <span>{l.status}</span>
              <span className={cn('w-28 text-right font-semibold', l.status < 300 ? 'text-ink' : 'text-red')}>{l.rule}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
