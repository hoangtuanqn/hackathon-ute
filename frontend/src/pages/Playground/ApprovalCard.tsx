import { useEffect, useState } from 'react';
import OwaspTags from '@/components/OwaspTags';
import Button from '@/components/ui/Button';
import { owaspForRule } from '@/constants/owasp';
import { cn } from '@/lib/utils';
import type { Run, RunEvent } from '@/types/playground';
import { ORIGIN_META, RISK_VI, SOURCE_VI } from '@/utils/events';

const FRICTION_SECONDS = 3;
const APPROVAL_TIMEOUT_SECONDS = 60;

const EFFECT_VI: Record<string, string> = {
  read: 'Chỉ đọc',
  write: 'Ghi dữ liệu',
  external: 'Gửi ra ngoài',
  financial: 'Tài chính',
};

interface PreviewParamView {
  path: string;
  value: string;
  origin: 'user' | 'unknown' | 'untrusted';
  source?: string;
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');

function Pill({ className, mono, title, children }: { className?: string; mono?: boolean; title?: string; children: string }) {
  return (
    <span title={title} className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', mono && 'font-mono font-medium', className)}>
      {children}
    </span>
  );
}

export function ApprovalActions({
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
  const [remaining, setRemaining] = useState(APPROVAL_TIMEOUT_SECONDS);

  useEffect(() => {
    setCooldown(needsFriction ? FRICTION_SECONDS : 0);
    setRemaining(APPROVAL_TIMEOUT_SECONDS);
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setRemaining((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [eventId, needsFriction]);

  const approveDisabled = submitting || cooldown > 0;
  return (
    <>
      <p className="mt-2 text-[13px] text-amber-900">
        {needsFriction && cooldown > 0
          ? `Hành động rủi ro cao: vui lòng đọc kỹ tham số ở trên trước khi duyệt (${cooldown}s). Còn ${remaining}s trước khi tự động từ chối.`
          : `Bạn có ${remaining} giây để bấm Duyệt / Từ chối (hoặc phản hồi qua Telegram). Hết giờ BitHawk tự động từ chối.`}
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

/** Shared OWASP ASI09 approval card used across Dễ hiểu, Chi tiết kỹ thuật, and Trace Replay. */
export default function ApprovalCard({
  event,
  run,
  decidingId,
  onDecide,
  compact = false,
}: {
  event: RunEvent;
  run: Run;
  decidingId?: string | null;
  onDecide?: (id: string, d: 'approve' | 'reject', argsHash?: string) => void;
  compact?: boolean;
}) {
  const d = event.detail ?? {};
  const pending = d.status === 'pending' && run.status === 'waiting_approval';
  const approved = d.status === 'approved';
  const submitting = decidingId === event.id;
  const previewParams = (d.previewParams as PreviewParamView[] | undefined) ?? [];
  const allowedEffects = (d.allowedEffects as string[] | undefined) ?? [];
  const intentDrift = d.intentDrift === true;
  const toolChaining = d.toolChaining === true;
  const argsHash = str(d.argsHash);
  const userPrompt = str(d.userPrompt);

  return (
    <div
      className={cn(
        'rounded-sm border text-sm',
        compact ? 'p-3' : 'p-4',
        pending ? 'border-amber-400 bg-amber-50/80' : approved ? 'border-emerald-300 bg-emerald-50/80' : 'border-red/35 bg-red/5',
      )}
    >
      <p className="text-[15px] font-semibold text-ink">
        {`Yêu cầu phê duyệt · Chuẩn ASI09${event.tool ? `: ${event.tool}` : ''}`}
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Pill className="bg-ink/10 text-ink">Nguồn: Policy Engine (không dùng LLM)</Pill>
        {event.risk && <Pill mono className="bg-ink/10 text-ink">{`rủi ro: ${RISK_VI[event.risk]}`}</Pill>}
        {event.ruleId && <Pill mono className="bg-ink/10 text-ink">{`rule: ${event.ruleId}`}</Pill>}
        {intentDrift && <Pill className="bg-red/15 text-red">LỆCH MỤC TIÊU · ASI01</Pill>}
        {toolChaining && <Pill className="bg-amber-100 text-amber-800">TOOL CHAINING · ASI02</Pill>}
        <OwaspTags ids={owaspForRule(event.ruleId, event.decision)} />
      </div>
      {str(d.reason) && <p className="mt-2 leading-relaxed text-ink">{str(d.reason)}</p>}
      {(userPrompt || previewParams.length > 0) && (
        <div className="mt-3 grid gap-3 rounded-lg border border-red/25 bg-paper p-3 text-xs md:grid-cols-2">
          <div className="space-y-1.5">
            <p className="font-semibold text-ink">Yêu cầu gốc · Intent Capsule</p>
            <p className="whitespace-pre-wrap text-sub">{userPrompt || '—'}</p>
            {allowedEffects.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-1">
                {allowedEffects.map((eff) => (
                  <Pill key={eff} title={eff} className="bg-emerald-100 text-emerald-800">{EFFECT_VI[eff] ?? eff}</Pill>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold text-ink">
              {`Hành động thật: ${event.tool ?? 'tool'}`}
              {argsHash ? ` · #${argsHash.slice(0, 8)}` : ''}
            </p>
            {previewParams.length > 0 ? (
              <ul className="space-y-1">
                {previewParams.map((p, idx) => {
                  const om = ORIGIN_META[p.origin] ?? ORIGIN_META.unknown;
                  const src = p.source ? (SOURCE_VI[p.source] ?? p.source) : null;
                  return (
                    <li key={`${p.path}-${idx}`} className="flex flex-wrap items-center gap-1.5 font-mono">
                      <span className="text-sub">{`${p.path}:`}</span>
                      <span className="text-ink [overflow-wrap:anywhere]">{p.value}</span>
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
            eventId={event.id}
            argsHash={argsHash || undefined}
            needsFriction={event.risk === 'high' || intentDrift || toolChaining}
            submitting={submitting}
            onDecide={onDecide}
          />
        ) : (
          <p className="mt-2 font-semibold text-amber-900">Đang chờ phê duyệt</p>
        )
      ) : (
        <p className="mt-2 font-semibold text-ink">{approved ? 'Đã duyệt (1 lần)' : 'Đã từ chối hoặc hết hạn'}</p>
      )}
    </div>
  );
}
