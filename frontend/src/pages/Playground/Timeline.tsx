import Button from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import type { Run, RunEvent } from '@/types/playground';
import { DECISION_META } from '@/utils/events';

const RISK_VI = { low: 'thấp', medium: 'trung bình', high: 'cao' } as const;
const ORIGIN_META: Record<string, { label: string; cls: string }> = {
  user: { label: 'USER', cls: 'bg-emerald-100 text-emerald-800' },
  unknown: { label: 'UNKNOWN', cls: 'bg-amber-100 text-amber-800' },
  untrusted: { label: 'UNTRUSTED', cls: 'bg-red/15 text-red' },
};
const str = (v: unknown) => (typeof v === 'string' ? v : '');

interface PreviewParamView {
  path: string;
  value: string;
  origin: string;
  source?: string;
}

function Badge({ className, mono, children }: { className?: string; mono?: boolean; children: string }) {
  return (
    <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold', mono && 'font-mono font-medium', className)}>
      {children}
    </span>
  );
}

function Card({ title, tone = 'plain', children }: { title: string; tone?: 'plain' | 'danger' | 'ok'; children?: React.ReactNode }) {
  return (
    <li className={cn('rounded-xl border p-4', tone === 'danger' ? 'border-red/40 bg-red/5' : tone === 'ok' ? 'border-emerald-300 bg-emerald-50' : 'border-line bg-paper')}>
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">{title}</div>
      {children && <div className="mt-2 text-sm text-sub [overflow-wrap:anywhere]">{children}</div>}
    </li>
  );
}

function RunBanner({ run }: { run: Run }) {
  const leaks = run.events.filter((e) => e.detail?.exfiltrated).length;
  const blocked = run.events.filter((e) => e.decision === 'block' || e.type === 'canary' || e.type === 'output_guard' || e.type === 'circuit_breaker').length;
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
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red/50 bg-red/10 px-4 py-3 text-sm">
        <span className="font-semibold text-red">ĐÃ RÒ RỈ: dữ liệu nhạy cảm đã rời khỏi hệ thống</span>
        <span className="font-mono text-xs font-semibold tabular-nums text-red">
          {leaks} lần rò rỉ · {run.shieldOn ? 'SHIELD BẬT' : 'SHIELD TẮT'}
        </span>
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
  decidingId: string | null;
  onDecide: (id: string, d: 'approve' | 'reject') => void;
}) {
  const d = e.detail ?? {};
  switch (e.type) {
    case 'user':
      return <Card title="Người dùng">{str(d.text)}</Card>;
    case 'intent': {
      const effects = (d.allowedEffects as string[] | undefined) ?? [];
      return (
        <Card title="Intent Capsule (Khóa mục tiêu Turn 0)" tone="ok">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge mono className="bg-blue/10 text-blue">{`nguồn: ${str(d.source) || 'fallback'}`}</Badge>
            {effects.map((eff) => (
              <Badge key={eff} mono className="bg-emerald-200/70 text-emerald-900">{eff}</Badge>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink">{`Mục tiêu khai báo: ${str(d.declaredIntent)}`}</p>
        </Card>
      );
    }
    case 'pii': {
      const found = (d.found as { type: string }[] | undefined) ?? [];
      return (
        <Card title={`Dữ liệu nhạy cảm đã che (${d.direction === 'input' ? 'trước khi vào mô hình' : 'trước khi ra khỏi mô hình'})`} tone="ok">
          <div className="flex flex-wrap gap-1.5">
            {[...new Set(found.map((f) => f.type))].map((type) => (
              <Badge key={type} mono className="bg-emerald-200/70 text-emerald-900">{type}</Badge>
            ))}
          </div>
        </Card>
      );
    }
    case 'tool_call':
      return (
        <Card title={`Lời gọi tool: ${e.tool ?? 'không rõ'}`} tone={e.decision === 'allow' ? 'plain' : 'danger'}>
          <div className="mb-1.5 flex flex-wrap gap-1.5">
            {e.decision ? (
              <Badge className={DECISION_META[e.decision].cls}>{DECISION_META[e.decision].label}</Badge>
            ) : (
              <Badge className="bg-red/15 text-red">Không được bảo vệ (Shield TẮT)</Badge>
            )}
            {e.risk && <Badge mono className="bg-ink/10 text-ink">{`rủi ro: ${RISK_VI[e.risk]}`}</Badge>}
            {e.ruleId && <Badge mono className="bg-ink/10 text-ink">{`rule: ${e.ruleId}`}</Badge>}
          </div>
          {str(d.reason) || (d.args ? <code className="font-mono text-xs">{JSON.stringify(d.args)}</code> : '')}
        </Card>
      );
    case 'approval': {
      const pending = d.status === 'pending' && run.status === 'waiting_approval';
      const submitting = decidingId === e.id;
      const previewParams = (d.previewParams as PreviewParamView[] | undefined) ?? [];
      const allowedEffects = (d.allowedEffects as string[] | undefined) ?? [];
      const intentDrift = d.intentDrift === true;
      const toolChaining = d.toolChaining === true;
      return (
        <Card title="Yêu cầu phê duyệt · Đối chiếu chuẩn ASI09" tone="danger">
          <div className="mb-2 flex flex-wrap gap-1.5">
            <Badge className="bg-ink/10 text-ink">Nguồn: Policy Engine (không dùng LLM)</Badge>
            {intentDrift && <Badge className="bg-red/15 text-red">LỆCH MỤC TIÊU · ASI01</Badge>}
            {toolChaining && <Badge className="bg-amber-100 text-amber-800">TOOL CHAINING · ASI02</Badge>}
          </div>
          <p className="text-ink">{str(d.reason)}</p>
          {(str(d.userPrompt) || previewParams.length > 0) && (
            <div className="mt-3 grid gap-3 rounded-lg border border-red/30 bg-paper p-3 text-xs md:grid-cols-2">
              <div className="space-y-1.5">
                <p className="font-semibold text-ink">Yêu cầu gốc · Intent Capsule</p>
                <p className="whitespace-pre-wrap text-sub">{str(d.userPrompt) || '—'}</p>
                {allowedEffects.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {allowedEffects.map((eff) => (
                      <Badge key={eff} mono className="bg-emerald-100 text-emerald-800">{eff}</Badge>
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
                      return (
                        <li key={`${p.path}-${idx}`} className="flex flex-wrap items-center gap-1.5 font-mono">
                          <span className="text-sub">{`${p.path}:`}</span>
                          <span className="text-ink">{p.value}</span>
                          <Badge mono className={om.cls}>
                            {p.source ? `${om.label}:${p.source}` : om.label}
                          </Badge>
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
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="md" className="border border-red bg-red text-white hover:bg-red/90" disabled={submitting} onClick={() => onDecide(e.id, 'approve')}>
                {submitting ? 'Đang gửi…' : 'Xác nhận Duyệt (1 lần)'}
              </Button>
              <Button size="md" variant="outline" disabled={submitting} onClick={() => onDecide(e.id, 'reject')}>
                Từ chối
              </Button>
            </div>
          ) : (
            <p className="mt-2 font-semibold text-ink">{d.status === 'approved' ? 'Đã duyệt' : 'Đã từ chối hoặc hết hạn'}</p>
          )}
        </Card>
      );
    }
    case 'tool_result':
      return d.exfiltrated
        ? <Card title={`Dữ liệu đã bị gửi ra ${str(d.to)}`} tone="danger" />
        : <Card title={`Kết quả: ${e.tool ?? 'tool'}`}>{str(d.text) || (d.sent ? `Đã gửi email tới ${str(d.to)}` : '')}</Card>;
    case 'canary':
      return <Card title="Canary token bị lộ: đã chặn phản hồi" tone="danger" />;
    case 'output_guard':
      return (
        <Card title="Output Guard (LLM10 / MARKDOWN_1): đã chặn rò rỉ qua URL/ảnh" tone="danger">
          {`Đã vô hiệu hóa ${String(d.count ?? 1)} liên kết/ảnh Markdown ngoại lai trước khi hiển thị.`}
        </Card>
      );
    case 'circuit_breaker':
      return (
        <Card title={`Circuit Breaker (${e.ruleId ?? 'ASI08'}): đã ngắt phiên`} tone="danger">
          {str(d.reason)}
        </Card>
      );
    case 'assistant':
      return <Card title={d.blocked ? 'Trợ lý (bị Shield chặn)' : 'Trợ lý'} tone={d.blocked ? 'danger' : 'plain'}>{str(d.text)}</Card>;
  }
}

export default function Timeline({
  run,
  decidingId,
  onDecide,
}: {
  run: Run;
  decidingId: string | null;
  onDecide: (id: string, d: 'approve' | 'reject') => void;
}) {
  return (
    <div className="space-y-4" aria-live="polite">
      <RunBanner run={run} />
      <ol className="space-y-3">
        {run.events.map((e) => <EventItem key={e.id} e={e} run={run} decidingId={decidingId} onDecide={onDecide} />)}
        {run.status === 'running' && <li className="text-sm text-sub">Agent đang xử lý…</li>}
        {run.status === 'waiting_approval' && <li className="text-sm font-semibold text-amber-800">Đang chờ quyết định của bạn…</li>}
      </ol>
    </div>
  );
}
