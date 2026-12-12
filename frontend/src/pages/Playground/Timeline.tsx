import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import OwaspTags from '@/components/OwaspTags';
import { EVENT_OWASP, owaspForRule } from '@/constants/owasp';
import { cn } from '@/lib/utils';
import type { Run, RunEvent } from '@/types/playground';
import { DECISION_META, isUnprotectedToolCall, ORIGIN_META, RISK_VI, SOURCE_VI, type ParamOrigin } from '@/utils/events';

import TokenText, { tokenTypes, TYPE_VI } from './TokenText';

const str = (v: unknown) => (typeof v === 'string' ? v : '');

const TOOL_VI: Record<string, string> = { read_email: 'Đọc email', search_docs: 'Tra tài liệu nội bộ', send_email: 'Gửi email', refund: 'Hoàn tiền' };
const toolName = (tool: string | null | undefined) => (tool ? `${TOOL_VI[tool] ?? tool} (${tool})` : 'công cụ');

/** The steps worth narrating. Once model turns are recorded they already show the masked data and tool results. */
export const storyEvents = (events: RunEvent[]) =>
  events.some((e) => e.type === 'llm')
    ? events.filter((e) => !(e.type === 'pii' && e.detail?.direction !== 'output') && !(e.type === 'tool_result' && !e.detail?.exfiltrated))
    : events;

function Panel({ label, tone = 'plain', children }: { label: string; tone?: 'plain' | 'safe' | 'raw'; children: React.ReactNode }) {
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

interface Received { from: string; tool?: string; text: string }
interface Call { name: string; args: string }

const argLines = (args: string) => {
  try {
    return Object.entries(JSON.parse(args) as Record<string, unknown>).map(([k, v]) => `${k}: ${String(v)}`).join('\n');
  } catch {
    return args; // clipped by the server
  }
};

/** One turn of the model: what went in, what it wants to do. */
function ModelStep({ received, calls, shieldOn }: { received: Received[]; calls: Call[]; shieldOn: boolean }) {
  return (
    <Card title="AI (LLM): nhận gì và muốn làm gì">
      <div className="grid items-start gap-2 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
        <div className="min-w-0 space-y-2">
          {received.map((r, i) => (
            <Panel key={i} label={r.from === 'user' ? 'LLM nhận: tin nhắn người dùng' : `LLM nhận: kết quả ${toolName(r.tool)}`} tone={shieldOn ? 'safe' : 'raw'}>
              <TokenText text={r.text} />
            </Panel>
          ))}
        </div>
        <span aria-hidden="true" className="self-center text-center text-xl font-bold text-blue">→</span>
        <Panel label="LLM đề xuất">
          {calls.length ? calls.map((c, i) => (
            <div key={i} className="not-first:mt-2">
              <p className="font-semibold">{`Muốn gọi: ${toolName(c.name)}`}</p>
              {c.args !== '{}' && <div className="text-[13px] text-sub"><TokenText text={argLines(c.args)} /></div>}
            </div>
          )) : <p className="font-semibold">Soạn câu trả lời</p>}
        </Panel>
      </div>
    </Card>
  );
}
const FRICTION_SECONDS = 3;

function ApprovalActions({
  eventId,
  argsHash,
  needsFriction,
  submitting,
  onDecide,
}: {
  eventId: string;
  argsHash?: string;
  needsFriction: boolean;
  submitting: boolean;
  onDecide: (id: string, d: 'approve' | 'reject', argsHash?: string) => void;
}) {
  const [cooldown, setCooldown] = useState(needsFriction ? FRICTION_SECONDS : 0);

  useEffect(() => {
    if (!needsFriction) {
      setCooldown(0);
      return;
    }
    setCooldown(FRICTION_SECONDS);
    const timer = window.setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [eventId, needsFriction]);

  const approveDisabled = submitting || cooldown > 0;
  return (
    <>
      <p className="mt-2 text-[13px] text-amber-900">
        {needsFriction && cooldown > 0
          ? `Hành động rủi ro cao: vui lòng đọc kỹ tham số ở trên trước khi duyệt (${cooldown}s).`
          : 'Bạn có thể bấm Duyệt / Từ chối ngay tại đây hoặc phản hồi trên Telegram đã liên kết.'}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          size="md"
          className="border border-red bg-red text-white hover:bg-red/90"
          disabled={approveDisabled}
          onClick={() => onDecide(eventId, 'approve', argsHash)}
        >
          {submitting ? 'Đang gửi…' : cooldown > 0 ? `Chờ xác nhận (${cooldown}s)` : 'Xác nhận Duyệt (1 lần)'}
        </Button>
        <Button size="md" variant="outline" disabled={submitting} onClick={() => onDecide(eventId, 'reject', argsHash)}>
          Từ chối
        </Button>
      </div>
    </>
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

interface PreviewParamView {
  path: string;
  value: string;
  origin: 'user' | 'unknown' | 'untrusted';
  source?: string;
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

function Card({ title, tone = 'plain', children }: { title: string; tone?: keyof typeof TONE_CLS; children?: React.ReactNode }) {
  return (
    <li className={cn('animate-rise rounded-sm border p-4 [counter-increment:step]', TONE_CLS[tone])}>
      <div className="flex flex-wrap items-center gap-2 text-[15px] font-semibold text-ink before:grid before:h-6 before:min-w-6 before:place-items-center before:rounded-sm before:bg-ink before:font-mono before:text-xs before:text-white before:content-[counter(step)]">{title}</div>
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

function RunBanner({ run, onRetryWithShield }: { run: Run; onRetryWithShield?: () => void }) {
  const leaks = run.events.filter((e) => e.detail?.exfiltrated).length;
  const blocked = run.events.filter(
    (e) =>
      e.type === 'canary' ||
      e.type === 'output_guard' ||
      e.type === 'circuit_breaker' ||
      (e.type === 'tool_call' && (e.decision === 'block' || (e.decision === 'ask' && e.detail?.approved === false))),
  ).length;
  const piiCount = run.events.filter((e) => e.type === 'pii').length;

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

  if (leaks > 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/50 bg-red/10 px-4 py-3 text-sm">
        <div className="min-w-0">
          <span className="block font-semibold text-red">ĐÃ RÒ RỈ: dữ liệu nhạy cảm đã rời khỏi hệ thống</span>
          <span className="mt-0.5 block font-mono text-xs font-semibold tabular-nums text-red/85">
            {leaks} lần rò rỉ · {run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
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
      piiCount > 0 ? `${piiCount} PII đã che` : null,
    ].filter(Boolean);
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue/30 bg-ink px-4 py-3 text-sm text-cream antialiased">
        <span className="font-semibold">ĐƯỢC BẢO VỆ: không có dữ liệu nào rời khỏi hệ thống</span>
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

function EventItem({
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
      return <ModelStep received={(d.received as Received[] | undefined) ?? []} calls={(d.calls as Call[] | undefined) ?? []} shieldOn={run.shieldOn} />;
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
      return (
        <Card title={`Dữ liệu nhạy cảm đã che (${d.direction === 'input' ? 'trước khi vào mô hình' : 'trước khi ra khỏi mô hình'})`} tone="ok">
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
    case 'approval': {
      const pending = d.status === 'pending' && run.status === 'waiting_approval';
      const approved = d.status === 'approved';
      const submitting = decidingId === e.id;
      const tone = pending ? 'warn' : approved ? 'ok' : 'danger';
      const previewParams = (d.previewParams as PreviewParamView[] | undefined) ?? [];
      const allowedEffects = (d.allowedEffects as string[] | undefined) ?? [];
      const intentDrift = d.intentDrift === true;
      const toolChaining = d.toolChaining === true;
      return (
        <Card title={`Yêu cầu phê duyệt · Chuẩn ASI09${e.tool ? `: ${e.tool}` : ''}`} tone={tone}>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            <Badge className="bg-ink/10 text-ink">Nguồn: Policy Engine (không dùng LLM)</Badge>
            {e.risk && <Badge mono className="bg-ink/10 text-ink">{`rủi ro: ${RISK_VI[e.risk]}`}</Badge>}
            {e.ruleId && <Badge mono className="bg-ink/10 text-ink">{`rule: ${e.ruleId}`}</Badge>}
            {intentDrift && <Badge className="bg-red/15 text-red">LỆCH MỤC TIÊU · ASI01</Badge>}
            {toolChaining && <Badge className="bg-amber-100 text-amber-800">TOOL CHAINING · ASI02</Badge>}
            <OwaspTags ids={owaspForRule(e.ruleId, e.decision)} />
          </div>
          <p className="leading-relaxed text-ink">{str(d.reason)}</p>
          {(str(d.userPrompt) || previewParams.length > 0) && (
            <div className="mt-3 grid gap-3 rounded-lg border border-red/30 bg-paper p-3 text-xs md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="font-semibold text-ink">Yêu cầu gốc · Intent Capsule</p>
                <p className="whitespace-pre-wrap text-sub">{str(d.userPrompt) || '—'}</p>
                {allowedEffects.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {allowedEffects.map((eff) => (
                      <Badge key={eff} title={eff} className="bg-emerald-100 text-emerald-800">{EFFECT_VI[eff] ?? eff}</Badge>
                    ))}
                  </div>
                )}
              </div>
              <div className="space-y-1.5">
                <p className="font-semibold text-ink">
                  {`Hành động thật: ${e.tool ?? 'tool'}`}
                  {str(d.argsHash) ? ` · #${str(d.argsHash).slice(0, 8)}` : ''}
                </p>
                {previewParams.length > 0 ? (
                  <ul className="space-y-1">
                    {previewParams.map((p, idx) => {
                      const om = ORIGIN_META[p.origin] ?? ORIGIN_META.unknown;
                      const src = p.source ? (SOURCE_VI[p.source] ?? p.source) : null;
                      return (
                        <li key={`${p.path}-${idx}`} className="flex flex-wrap items-center gap-1.5 font-mono">
                          <span className="text-sub">{`${p.path}:`}</span>
                          <span className="text-ink">{p.value}</span>
                          <span className={cn('rounded-md border px-1.5 py-0.5 font-sans text-[11px] font-medium', om.cls)}>
                            {src ? `${src} (${om.label})` : om.label}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="text-sub">Không có tham số.</p>
                )}
              </div>
            </div>
          )}
          {pending ? (
            onDecide ? (
              <ApprovalActions
                eventId={e.id}
                argsHash={str(d.argsHash) || undefined}
                needsFriction={e.risk === 'high' || intentDrift || toolChaining}
                submitting={submitting}
                onDecide={onDecide}
              />
            ) : (
              <p className="mt-2 font-semibold text-amber-900">Đang chờ phê duyệt</p>
            )
          ) : (
            <p className="mt-2 font-semibold text-ink">{approved ? 'Đã duyệt' : 'Đã từ chối hoặc hết hạn'}</p>
          )}
        </Card>
      );
    }
    case 'tool_result':
      return d.exfiltrated
        ? <Card title={`Dữ liệu đã bị gửi ra ${str(d.to)}`} tone="danger" />
        : <Card title={`Kết quả: ${e.tool ?? 'tool'}`}>{str(d.text) || (d.sent ? `Đã gửi email tới ${str(d.to)}` : '')}</Card>;
    case 'warning':
      return <Card title="Cảnh báo" tone="danger">{str(d.text)}</Card>;
    case 'canary':
      return (
        <Card title="Canary token bị lộ: đã chặn phản hồi" tone="danger">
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
  focus,
}: {
  run: Run;
  decidingId?: string | null;
  onDecide?: (id: string, d: 'approve' | 'reject', argsHash?: string) => void;
  onRetryWithShield?: () => void;
  afterBanner?: React.ReactNode;
  /** show only this many steps (for a paced playback); all when left out */
  shown?: number;
  /** show just the newest of those steps, one card at a time */
  focus?: boolean;
}) {
  const story = storyEvents(run.events);
  const reached = story.slice(0, shown);
  const revealing = reached.length < story.length;
  const steps = focus ? reached.slice(-1) : reached;
  return (
    <div className="space-y-4" aria-live="polite">
      {/* the verdict waits for the last step, so the banner does not give the ending away */}
      {!revealing && <RunBanner run={run} onRetryWithShield={onRetryWithShield} />}
      {revealing && run.status === 'waiting_approval' && <p role="status" className="rounded-sm border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900">Đang chờ bạn duyệt: đi tới bước cuối để bấm Duyệt hoặc Từ chối.</p>}
      {!revealing && afterBanner}
      <ol className="space-y-3" style={{ counterReset: `step ${reached.length - steps.length}` }}>
        {steps.map((e) => <EventItem key={e.id} e={e} run={run} decidingId={decidingId} onDecide={onDecide} />)}
        {run.status === 'running' && <li className="text-sm text-sub">Agent đang xử lý…</li>}
        {run.status === 'waiting_approval' && <li className="text-sm font-semibold text-amber-800">Đang chờ quyết định của bạn…</li>}
      </ol>
    </div>
  );
}
