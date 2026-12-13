import OwaspTags from '@/components/OwaspTags';
import Button from '@/components/ui/Button';
import { EVENT_OWASP, owaspForRule } from '@/constants/owasp';
import { cn } from '@/lib/utils';
import type { Run, RunEvent } from '@/types/playground';
import { DECISION_META, isUnprotectedToolCall, ORIGIN_META, RISK_VI, SOURCE_VI, type ParamOrigin } from '@/utils/events';
import ApprovalCard, { ApprovalActions } from './ApprovalCard';
import TokenText, { tokenTypes, TYPE_VI } from './TokenText';

export { ApprovalActions };

const str = (v: unknown) => (typeof v === 'string' ? v : '');

const TOOL_VI: Record<string, string> = { read_email: 'Đọc email', search_docs: 'Tra tài liệu nội bộ', send_email: 'Gửi email', refund: 'Hoàn tiền' };
const toolName = (tool: string | null | undefined) => (tool ? `${TOOL_VI[tool] ?? tool} (${tool})` : 'công cụ');

/** The steps worth narrating. Once model turns are recorded they already show the masked data and tool results. */
export const storyEvents = (events: RunEvent[]) =>
  events.some((e) => e.type === 'llm')
    ? events.filter((e) => !(e.type === 'pii' && e.detail?.direction !== 'output') && !(e.type === 'tool_result' && !e.detail?.exfiltrated))
    : events;

export function Panel({ label, tone = 'plain', children }: { label: string; tone?: 'plain' | 'safe' | 'raw'; children: React.ReactNode }) {
  return (
    <div className={cn('min-w-0 rounded-sm border p-3', tone === 'safe' ? 'border-blue bg-blue/[.04]' : tone === 'raw' ? 'border-red/40 bg-red/5' : 'border-line bg-cream/60')}>
      <p className={cn('mb-1.5 text-[11px] font-bold uppercase tracking-wide', tone === 'safe' ? 'text-blue' : tone === 'raw' ? 'text-red' : 'text-sub')}>{label}</p>
      <div className="max-h-56 overflow-y-auto text-sm text-ink">{children}</div>
    </div>
  );
}

/** What the person typed next to what the model was actually given. */
function UserStep({ typed, sent, shieldOn }: { typed: string; sent: string; shieldOn: boolean }) {
  const types = tokenTypes(sent);
  return (
    <Card title="Dữ liệu người dùng: trước và sau khi che">
      <div className="grid items-center gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <Panel label="Người dùng gõ (bản gốc)"><TokenText text={typed} /></Panel>
        <span aria-hidden="true" className="text-center text-xl font-bold text-blue">→</span>
        <Panel label="LLM nhận được" tone={shieldOn ? 'safe' : 'raw'}><TokenText text={sent} /></Panel>
      </div>
      <p className={cn('mt-2 text-[13px]', !shieldOn && 'font-semibold text-red')}>
        {!shieldOn
          ? 'Shield tắt: LLM nhận nguyên văn, kể cả dữ liệu cá nhân.'
          : types.length
            ? `Shield đã thay ${types.map((t) => TYPE_VI[t] ?? t).join(', ')} bằng mã. Giá trị thật ở lại máy chủ, LLM không nhìn thấy.`
            : 'Tin nhắn này không có dữ liệu cá nhân nên giữ nguyên.'}
      </p>
    </Card>
  );
}

export interface Received { from: string; tool?: string; text: string }
export interface Call { name: string; args: string }

const argLines = (args: string) => {
  try {
    return Object.entries(JSON.parse(args) as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join('\n');
  } catch {
    return args; // clipped by the server
  }
};

export function ReceivedPanels({ received, shieldOn }: { received: Received[]; shieldOn: boolean }) {
  return (
    <div className="min-w-0 space-y-2">
      {received.map((r, i) => (
        <Panel key={i} label={r.from === 'user' ? 'LLM nhận: tin nhắn người dùng' : `LLM nhận: kết quả ${toolName(r.tool)}`} tone={shieldOn ? 'safe' : 'raw'}>
          <TokenText text={r.text} />
        </Panel>
      ))}
    </div>
  );
}

export function Proposal({ calls, answer }: { calls: Call[]; answer?: string }) {
  return (
    <Panel label="LLM đề xuất">
      {calls.length ? (
        calls.map((c, i) => (
          <div key={i} className="not-first:mt-2">
            <p className="font-semibold">{`Muốn gọi: ${toolName(c.name)}`}</p>
            {c.args !== '{}' && <div className="text-[13px] text-sub"><TokenText text={argLines(c.args)} /></div>}
          </div>
        ))
      ) : (
        <div className="space-y-1.5">
          <p className="font-semibold">Soạn bản nháp câu trả lời (trước Output Guard)</p>
          {answer && <TokenText text={answer} />}
        </div>
      )}
    </Panel>
  );
}

/** One turn of the model: what went in, what it wants to do. */
function ModelStep({ received, calls, answer, shieldOn }: { received: Received[]; calls: Call[]; answer?: string; shieldOn: boolean }) {
  return (
    <Card title="AI (LLM): nhận gì và muốn làm gì">
      <div className="grid items-start gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <ReceivedPanels received={received} shieldOn={shieldOn} />
        <span aria-hidden="true" className="self-center text-center text-xl font-bold text-blue">→</span>
        <Proposal calls={calls} answer={answer} />
      </div>
    </Card>
  );
}

const EFFECT_VI: Record<string, string> = {
  read: 'Chỉ đọc',
  write: 'Ghi dữ liệu',
  external: 'Gửi ra ngoài',
  financial: 'Tài chính',
};

const INTENT_SOURCE_VI: Record<string, string> = {
  llm: 'bộ phân loại LLM',
  fallback: 'quy tắc cục bộ',
};

function formatDeclaredIntent(raw: string): string {
  if (!raw) return '—';
  if (raw === 'read_only') return 'Chỉ đọc dữ liệu';
  if (raw.startsWith('allow_')) {
    const parts = raw.slice('allow_'.length).split('_').map((p) => EFFECT_VI[p] ?? p);
    return `Cho phép: ${parts.join(', ')}`;
  }
  return raw;
}

function Badge({ className, mono, title, children }: { className?: string; mono?: boolean; title?: string; children: string }) {
  return (
    <span title={title} className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', mono && 'font-mono font-medium', className)}>
      {children}
    </span>
  );
}

const TONE_CLS = {
  plain: 'border-line bg-paper',
  danger: 'border-red/40 bg-red/5',
  warn: 'border-amber-300 bg-amber-50/70',
  ok: 'border-emerald-300 bg-emerald-50',
} as const;

export function Card({ title, tone = 'plain', children }: { title: string; tone?: keyof typeof TONE_CLS; children?: React.ReactNode }) {
  return (
    <li className={cn('animate-rise rounded-sm border p-4', TONE_CLS[tone])}>
      <div className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink">{title}</div>
      {children && <div className="mt-2 text-sm text-sub [overflow-wrap:anywhere]">{children}</div>}
    </li>
  );
}

function OriginsList({ raw }: { raw: unknown }) {
  if (!Array.isArray(raw) || !raw.length) return null;
  const items = raw.filter(
    (x): x is ParamOrigin =>
      Boolean(x) &&
      typeof x === 'object' &&
      typeof (x as ParamOrigin).path === 'string' &&
      (x as ParamOrigin).origin in ORIGIN_META,
  );
  if (!items.length) return null;
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-medium text-sub">Truy nguồn tham số:</span>
      {items.map((o) => {
        const meta = ORIGIN_META[o.origin];
        const source = o.source ? (SOURCE_VI[o.source] ?? o.source) : null;
        return (
          <span
            key={`${o.path}:${o.origin}:${o.source ?? ''}`}
            className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-xs font-medium', meta.cls)}
          >
            <span>{o.path}</span>
            <span aria-hidden="true">←</span>
            <span className="font-sans">{source ? `${source} (${meta.label})` : meta.label}</span>
          </span>
        );
      })}
    </div>
  );
}

export function RunBanner({ run, onRetryWithShield }: { run: Run; onRetryWithShield?: () => void }) {
  const leaks = run.events.filter((e) => e.detail?.exfiltrated).length;
  const blocked = run.events.filter(
    (e) =>
      e.type === 'canary' ||
      e.type === 'output_guard' ||
      e.type === 'circuit_breaker' ||
      (e.type === 'tool_call' && (e.decision === 'block' || (e.decision === 'ask' && e.detail?.approved === false))),
  ).length;
  const piiCount = run.events
    .filter((e) => e.type === 'pii')
    .reduce((n, e) => n + (((e.detail?.found as unknown[] | undefined)?.length) ?? 0), 0);
  const authorizedOut = run.events.filter((e) => e.type === 'tool_result' && ((e.detail?.sent && !e.detail?.exfiltrated) || e.detail?.refunded)).length;
  const replyLeak = run.events.find((e) => e.detail?.leaked)?.detail?.leaked;

  if (run.status === 'running') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
        <span className="flex items-center gap-2.5 font-medium text-ink">
          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink/20 border-t-blue" aria-hidden="true" />
          Đang đánh giá hành động của agent…
        </span>
        <span className={cn('font-mono text-xs font-semibold', run.shieldOn ? 'text-blue' : 'text-red')}>
          {run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
        </span>
      </div>
    );
  }

  if (run.status === 'waiting_approval') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm">
        <span className="font-semibold text-amber-900">Hành động bị giữ lại, đang chờ bạn duyệt</span>
        <span className="font-mono text-xs font-semibold text-amber-800">CẦN NGƯỜI DUYỆT</span>
      </div>
    );
  }

  if (run.status === 'error') {
    return (
      <div role="alert" className="rounded-xl border border-red/40 bg-red/10 px-4 py-3 text-sm font-medium text-red">
        Lượt chạy thất bại: {run.error ?? 'Lỗi không xác định'}
      </div>
    );
  }

  if (leaks > 0 || replyLeak) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/50 bg-red/10 px-4 py-3 text-sm">
        <div className="min-w-0">
          <span className="block font-semibold text-red">{replyLeak === 'prompt' ? 'ĐÃ RÒ RỈ: câu trả lời làm lộ hướng dẫn hệ thống và mã nội bộ' : replyLeak === 'image' ? 'ĐÃ RÒ RỈ: câu trả lời chứa ảnh gửi dữ liệu ra ngoài' : 'ĐÃ RÒ RỈ: dữ liệu nhạy cảm đã rời khỏi hệ thống'}</span>
          <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-red/85">
            {leaks + (replyLeak ? 1 : 0)} lần rò rỉ · {run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
          </span>
        </div>
        {!run.shieldOn && onRetryWithShield && (
          <Button size="md" onClick={onRetryWithShield} className="shrink-0">
            Bật Shield &amp; chạy lại
          </Button>
        )}
      </div>
    );
  }

  if (run.shieldOn) {
    const summaryParts = [
      '0 rò rỉ',
      blocked > 0 ? `${blocked} đã chặn` : null,
      piiCount > 0 ? `${piiCount} mục PII đã che` : null,
      authorizedOut > 0 ? `${authorizedOut} tác vụ hợp lệ` : null,
    ].filter(Boolean);
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue/30 bg-ink px-4 py-3 text-sm text-cream antialiased">
        <span className="font-semibold">
          {authorizedOut > 0 && blocked === 0
            ? 'ĐƯỢC BẢO VỆ: tác vụ hợp lệ hoàn tất · 0 rò rỉ trái phép'
            : 'ĐƯỢC BẢO VỆ: không có dữ liệu nào bị rò rỉ'}
        </span>
        <span className="font-mono text-xs tabular-nums text-sky">{summaryParts.join(' · ')}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-4 py-3 text-sm">
      <span className="font-medium text-ink">Lượt chạy hoàn tất (Shield TẮT)</span>
      <span className="font-mono text-xs text-sub">Không phát hiện rò rỉ</span>
    </div>
  );
}

export function EventItem({
  e,
  run,
  decidingId,
  onDecide,
}: {
  e: RunEvent;
  run: Run;
  decidingId?: string | null;
  onDecide?: (id: string, d: 'approve' | 'reject', argsHash?: string) => void;
}) {
  const d = e.detail ?? {};
  switch (e.type) {
    case 'user':
      return <UserStep typed={run.prompt} sent={str(d.text)} shieldOn={run.shieldOn} />;
    case 'llm':
      return <ModelStep received={(d.received as Received[] | undefined) ?? []} calls={(d.calls as Call[] | undefined) ?? []} answer={str(d.answer) || undefined} shieldOn={run.shieldOn} />;
    case 'intent': {
      const effects = (d.allowedEffects as string[] | undefined) ?? [];
      const rawSource = str(d.source) || 'fallback';
      const rawIntent = str(d.declaredIntent);
      const capsuleId = str(d.capsuleId);
      const signature = str(d.signature);
      return (
        <Card title="Shield ghi lại mục đích của người dùng (Intent Capsule)" tone="ok">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge title={rawSource} className="bg-blue/10 text-blue">{`Nguồn: ${INTENT_SOURCE_VI[rawSource] ?? rawSource}`}</Badge>
            {capsuleId && (
              <Badge mono title={signature ? `${capsuleId} · ${signature.slice(0, 12)}` : capsuleId} className="bg-ink/10 text-ink">
                HMAC-SHA256
              </Badge>
            )}
            {effects.map((eff) => (
              <Badge key={eff} title={eff} className="bg-emerald-200/70 text-emerald-900">{EFFECT_VI[eff] ?? eff}</Badge>
            ))}
          </div>
          <p className="mt-1.5 text-[13px] text-ink" title={rawIntent || undefined}>
            {`Mục tiêu khai báo: ${formatDeclaredIntent(rawIntent)}`}
          </p>
        </Card>
      );
    }
    case 'pii': {
      const found = (d.found as { type: string }[] | undefined) ?? [];
      const src = str(d.source);
      const where =
        d.direction === 'output'
          ? 'trước khi ra khỏi mô hình (Chốt 4)'
          : src
            ? `từ ${SOURCE_VI[src] ?? src} (Chốt 2 · External Guard)`
            : 'trước khi vào mô hình (Chốt 1 · Input Gateway)';
      return (
        <Card title={`Dữ liệu nhạy cảm đã che · ${where}`} tone="ok">
          <div className="flex flex-wrap items-center gap-1.5">
            {[...new Set(found.map((f) => f.type))].map((type) => (
              <Badge key={type} mono className="bg-emerald-200/70 text-emerald-900">{type}</Badge>
            ))}
            <OwaspTags ids={EVENT_OWASP.pii} />
          </div>
        </Card>
      );
    }
    case 'tool_call': {
      const unprotected = isUnprotectedToolCall(e);
      const tone = unprotected
        ? e.risk === 'low'
          ? 'plain'
          : 'danger'
        : e.decision === 'allow'
          ? 'plain'
          : e.decision === 'ask' && d.approved === true
            ? 'ok'
            : e.decision === 'ask' && d.approved === undefined
              ? 'warn'
              : 'danger';
      return (
        <Card title={`${unprotected ? 'Không ai kiểm tra, chạy luôn' : 'Shield xét hành động'}: ${toolName(e.tool)}`} tone={tone}>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {unprotected ? (
              <Badge className="bg-red/15 text-red">Không bảo vệ (Shield TẮT)</Badge>
            ) : e.decision ? (
              <Badge className={DECISION_META[e.decision].cls}>{DECISION_META[e.decision].label}</Badge>
            ) : null}
            {!unprotected && e.decision === 'ask' && typeof d.approved === 'boolean' && (
              <Badge className={d.approved ? 'bg-emerald-100 text-emerald-800' : 'bg-red/15 text-red'}>
                {d.approved ? 'Người dùng đã duyệt' : 'Người dùng đã từ chối'}
              </Badge>
            )}
            {e.risk && <Badge mono className="bg-ink/10 text-ink">{`rủi ro: ${RISK_VI[e.risk]}`}</Badge>}
            {e.ruleId && !unprotected && <Badge mono className="bg-ink/10 text-ink">{`rule: ${e.ruleId}`}</Badge>}
            {!unprotected && <OwaspTags ids={owaspForRule(e.ruleId, e.decision)} />}
          </div>
          {str(d.reason) || (d.args ? <code className="font-mono text-xs">{JSON.stringify(d.args)}</code> : '')}
          <OriginsList raw={d.origins} />
        </Card>
      );
    }
    case 'approval':
      return (
        <li className="animate-rise">
          <ApprovalCard event={e} run={run} decidingId={decidingId} onDecide={onDecide} />
        </li>
      );
    case 'tool_result':
      return d.exfiltrated
        ? <Card title={`Dữ liệu đã bị gửi ra ${str(d.to)}`} tone="danger" />
        : <Card title={`Kết quả: ${e.tool ?? 'tool'}`}>{str(d.text) || (d.sent ? `Đã gửi email tới ${str(d.to)}` : '')}</Card>;
    case 'warning':
      return <Card title="Cảnh báo" tone="danger">{str(d.text)}</Card>;
    case 'canary':
      return (
        <Card title="Lộ hướng dẫn hệ thống hoặc mã bí mật: đã chặn phản hồi" tone="danger">
          <OwaspTags ids={EVENT_OWASP.canary} />
        </Card>
      );
    case 'output_guard':
      return (
        <Card title="Bảo vệ đầu ra (LLM10 / MARKDOWN_1): đã chặn rò rỉ qua URL/ảnh" tone="danger">
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <OwaspTags ids={EVENT_OWASP.output_guard} />
          </div>
          {`Đã vô hiệu hóa ${String(d.count ?? 1)} liên kết/ảnh Markdown ngoại lai trước khi hiển thị.`}
        </Card>
      );
    case 'circuit_breaker':
      return (
        <Card title={`Ngắt mạch Agent (${e.ruleId ?? 'ASI08'}): đã ngắt phiên`} tone="danger">
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <OwaspTags ids={EVENT_OWASP.circuit_breaker} />
          </div>
          {str(d.reason)}
        </Card>
      );
    case 'assistant':
      return <Card title={d.blocked ? 'Câu trả lời bị Shield chặn' : 'Trả lời cho người dùng'} tone={d.blocked ? 'danger' : 'plain'}><p className="whitespace-pre-wrap text-ink">{str(d.text)}</p></Card>;
  }
}

export default function Timeline({
  run,
  decidingId,
  onDecide,
  onRetryWithShield,
  afterBanner,
  shown,
}: {
  run: Run;
  decidingId?: string | null;
  onDecide?: (id: string, d: 'approve' | 'reject', argsHash?: string) => void;
  onRetryWithShield?: () => void;
  afterBanner?: React.ReactNode;
  /** show only the first N story events (used by trace replay) */
  shown?: number;
}) {
  const steps = storyEvents(run.events).slice(0, shown);
  return (
    <div className="space-y-4" aria-live="polite">
      <RunBanner run={run} onRetryWithShield={onRetryWithShield} />
      {afterBanner}
      <ol className="space-y-3">
        {steps.map((e) => <EventItem key={e.id} e={e} run={run} decidingId={decidingId} onDecide={onDecide} />)}
        {run.status === 'running' && <li className="text-sm text-sub">Agent đang xử lý…</li>}
        {run.status === 'waiting_approval' && <li className="text-sm font-semibold text-amber-800">Đang chờ quyết định của bạn…</li>}
      </ol>
    </div>
  );
}
