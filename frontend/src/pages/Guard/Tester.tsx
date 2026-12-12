import { useState } from 'react';
import { guardLogsRequest, tryRequest, type Attempt } from '@/api-requests/guard.requests';
import Card from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import type { GuardDemoKit, GuardLog } from '@/types/guard';
import { errorMessage } from '@/utils/apiError';

type Reply = { status: number; data: unknown };
type ScenarioKind = 'pii' | 'read-attack' | 'write-attack';

interface Scenario {
  label: string;
  hint: string;
  kind: ScenarioKind;
  attempt: Attempt;
}

const scenarios = (t: GuardDemoKit['tokens']): Scenario[] => [
  { label: 'An xem đơn của mình', hint: 'Hợp lệ: vẫn được, nhưng dữ liệu nhạy cảm bị che', kind: 'pii', attempt: { method: 'GET', path: '/orders/1001', token: t.an } },
  { label: 'An xem đơn của Bình', hint: 'Đổi số trên URL (BOLA)', kind: 'read-attack', attempt: { method: 'GET', path: '/orders/1002', token: t.an } },
  { label: 'An tự sửa giá đơn', hint: 'Chèn thêm field "total" (mass assignment)', kind: 'write-attack', attempt: { method: 'PATCH', path: '/orders/1001', token: t.an, body: { address: '1 Đường Mới', total: 1 } } },
  { label: 'An sửa địa chỉ đơn của Bình', hint: 'Ghi vào dữ liệu người khác', kind: 'write-attack', attempt: { method: 'PATCH', path: '/orders/1002', token: t.an, body: { address: 'Địa chỉ của kẻ tấn công' } } },
];

const RULE_META: Record<string, { label: string; tone: string }> = {
  masked: { label: 'Đã che PII', tone: 'bg-blue/10 text-blue' },
  allow: { label: 'Cho phép', tone: 'bg-ink/8 text-sub' },
  bola: { label: 'Chặn BOLA', tone: 'bg-emerald-100 text-emerald-800' },
  'invalid-input': { label: 'Chặn field lạ', tone: 'bg-emerald-100 text-emerald-800' },
  'unknown-route': { label: 'Chặn route lạ', tone: 'bg-emerald-100 text-emerald-800' },
  'unknown-field': { label: 'Chặn query lạ', tone: 'bg-emerald-100 text-emerald-800' },
  'bad-token': { label: 'Chặn token sai', tone: 'bg-emerald-100 text-emerald-800' },
  'bad-key': { label: 'Sai API key', tone: 'bg-amber-100 text-amber-800' },
  'no-secret': { label: 'Thiếu JWT secret', tone: 'bg-red/15 text-red' },
  'upstream-error': { label: 'Lỗi API gốc', tone: 'bg-red/15 text-red' },
  'not-json': { label: 'Không phải JSON', tone: 'bg-red/15 text-red' },
  'upstream-unreachable': { label: 'API gốc lỗi', tone: 'bg-red/15 text-red' },
};

function directOutcome(reply: Reply, kind?: ScenarioKind) {
  if (reply.status >= 300) {
    return { text: `${reply.status}`, badge: 'bg-ink/8 text-sub', frame: 'border-line bg-cream/60' };
  }
  if (kind === 'pii') {
    return { text: `${reply.status} · LỘ PII`, badge: 'bg-amber-100 text-amber-900', frame: 'border-amber-300/80 bg-amber-50/40' };
  }
  if (kind === 'write-attack') {
    return { text: `${reply.status} · BỊ GHI ĐÈ`, badge: 'bg-red/15 text-red', frame: 'border-red/35 bg-red/[.03]' };
  }
  return { text: `${reply.status} · BỊ LỘ DỮ LIỆU`, badge: 'bg-red/15 text-red', frame: 'border-red/35 bg-red/[.03]' };
}

function guardedOutcome(reply: Reply, latestRule?: string) {
  if (reply.status >= 400 && reply.status < 500) {
    return { text: `${reply.status} · ĐÃ CHẶN`, badge: 'bg-emerald-100 text-emerald-800', frame: 'border-emerald-300/80 bg-emerald-50/40' };
  }
  if (reply.status < 300) {
    if (latestRule === 'masked') {
      return { text: `${reply.status} · ĐÃ CHE PII`, badge: 'bg-emerald-100 text-emerald-800', frame: 'border-emerald-300/80 bg-emerald-50/40' };
    }
    return { text: `${reply.status} · CHO PHÉP`, badge: 'bg-emerald-100 text-emerald-800', frame: 'border-emerald-300/80 bg-emerald-50/40' };
  }
  return { text: `${reply.status} · LỖI HỆ THỐNG`, badge: 'bg-red/15 text-red', frame: 'border-red/35 bg-red/[.03]' };
}

function Result({
  title,
  mode,
  reply,
  scenarioKind,
  latestRule,
}: {
  title: string;
  mode: 'direct' | 'guarded';
  reply?: Reply;
  scenarioKind?: ScenarioKind;
  latestRule?: string;
}) {
  const outcome = reply ? (mode === 'direct' ? directOutcome(reply, scenarioKind) : guardedOutcome(reply, latestRule)) : undefined;
  return (
    <div className={cn('min-w-0 rounded-lg border p-3.5 transition-colors', outcome ? outcome.frame : 'border-line bg-cream/60')}>
      <p className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-ink">
        {title}
        {outcome && (
          <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold', outcome.badge)}>
            {outcome.text}
          </span>
        )}
      </p>
      <pre className="mt-2.5 max-h-72 overflow-auto whitespace-pre-wrap font-mono text-[13px] leading-relaxed text-ink [overflow-wrap:anywhere]">
        {reply ? JSON.stringify(reply.data, null, 2) : 'Chọn một kịch bản ở trên.'}
      </pre>
    </div>
  );
}

export default function Tester({ demo, apiId, apiKey }: { demo: GuardDemoKit; apiId: string; apiKey: string }) {
  const [current, setCurrent] = useState<Scenario | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [direct, setDirect] = useState<Reply>();
  const [guarded, setGuarded] = useState<Reply>();
  const [logs, setLogs] = useState<GuardLog[]>([]);

  const fire = async (scenario: Scenario) => {
    setCurrent(scenario);
    setBusy(true);
    setError('');
    setDirect(undefined);
    setGuarded(undefined);
    try {
      // guarded first: a direct write would otherwise change the data the guard is about to check
      const g = await tryRequest(scenario.attempt, apiKey);
      const d = await tryRequest(scenario.attempt);
      const nextLogs = await guardLogsRequest(apiId);
      setGuarded(g);
      setDirect(d);
      setLogs(nextLogs);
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
            aria-pressed={current?.label === s.label}
            onClick={() => void fire(s)}
            className={cn('rounded-lg border px-3 py-2.5 text-left text-sm transition-colors hover:border-ink disabled:opacity-50', current?.label === s.label ? 'border-blue bg-blue/[.05]' : 'border-line bg-paper')}
          >
            <span className="font-semibold text-ink">{s.label}</span>
            <span className="mt-0.5 block text-[13px] text-sub">{s.hint}</span>
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-red">{error}</p>}
      <div className="mt-4 grid gap-3 lg:grid-cols-2" aria-live="polite">
        <Result title="Gọi thẳng API (không Guard)" mode="direct" reply={direct} scenarioKind={current?.kind} />
        <Result title="Gọi qua Guard" mode="guarded" reply={guarded} latestRule={logs[0]?.rule} />
      </div>
      {logs.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Lịch sử chặn của Guard</h3>
            <span className="text-xs font-medium tabular-nums text-sub">{logs.length} lượt gần nhất</span>
          </div>
          <ul className="divide-y divide-line text-[13px] text-sub">
            {logs.slice(0, 8).map((l) => {
              const meta = RULE_META[l.rule] ?? { label: l.rule, tone: 'bg-ink/8 text-sub' };
              return (
                <li key={l.id} className="flex items-center gap-3 py-2">
                  <span className="w-14 shrink-0 font-mono font-semibold text-ink">{l.method}</span>
                  <span className="min-w-0 flex-1 truncate font-mono text-ink">{l.path}</span>
                  <span className="shrink-0 font-mono tabular-nums text-sub">{l.status}</span>
                  <span
                    title={l.rule}
                    className={cn('inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', meta.tone)}
                  >
                    {meta.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </Card>
  );
}
