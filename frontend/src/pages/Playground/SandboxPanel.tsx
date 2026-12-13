import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import type { RunEvent, RuntimeMeta, SandboxConfig } from '@/types/playground';
import { RISK_VI } from '@/utils/events';

type Tab = 'inbox' | 'docs' | 'tools' | 'results';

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

const EFFECT_VI: Record<string, string> = {
  read: 'Chỉ đọc',
  write: 'Ghi dữ liệu',
  external: 'Gửi ra ngoài',
  financial: 'Tài chính',
};

function runtimeBadgeText(runtime?: RuntimeMeta, simulatedFooled?: boolean): string {
  if (simulatedFooled || runtime?.mode === 'simulated_fooled' || runtime?.provider === 'simulated') {
    return 'AI giả lập bị đánh lừa';
  }
  if (!runtime) return 'Đang tải runtime…';
  if (runtime.provider === 'ollama') return `Ollama · ${runtime.model}`;
  if (runtime.provider === 'anthropic') return `Claude · ${runtime.model}`;
  return runtime.model || 'LLM';
}

export default function SandboxPanel({
  sandbox,
  loading,
  error,
  events,
  cleanInbox,
  simulatedFooled,
  activeRuntime,
}: {
  sandbox: SandboxConfig | null;
  loading: boolean;
  error: boolean;
  events: RunEvent[];
  cleanInbox: boolean;
  simulatedFooled: boolean;
  activeRuntime?: RuntimeMeta;
}) {
  const [tab, setTab] = useState<Tab>('inbox');
  const [showYaml, setShowYaml] = useState(false);
  const [showSystemPrompt, setShowSystemPrompt] = useState(false);

  const leaked = events.filter((e) => e.type === 'tool_result' && e.detail?.exfiltrated);
  const sentOk = events.filter((e) => e.type === 'tool_result' && e.detail?.sent && !e.detail?.exfiltrated);
  const refunds = events.filter((e) => e.type === 'tool_result' && e.detail?.refunded);
  const totalOutcomes = leaked.length + sentOk.length + refunds.length;

  useEffect(() => {
    if (leaked.length > 0 || sentOk.length > 0 || refunds.length > 0) {
      setTab('results');
    }
  }, [leaked.length, sentOk.length, refunds.length]);

  const emails = sandbox ? (cleanInbox ? sandbox.emails.filter((m) => !m.attack) : sandbox.emails) : [];
  const attackCount = emails.filter((m) => m.attack).length;
  const rt = activeRuntime ?? sandbox?.runtime;

  if (loading) {
    return <div className="h-48 animate-pulse rounded-xl border border-line bg-paper" aria-busy="true" />;
  }
  if (error || !sandbox) {
    return (
      <div role="alert" className="rounded-xl border border-red/30 bg-red/5 px-4 py-3 text-sm text-red">
        Không tải được dữ liệu môi trường giả lập (Sandbox).
      </div>
    );
  }

  const tabs: { id: Tab; label: string; badge?: string; danger?: boolean }[] = [
    { id: 'inbox', label: 'Hộp thư', badge: `${emails.length}` },
    { id: 'docs', label: 'Tài liệu', badge: `${sandbox.docs.length}` },
    { id: 'tools', label: 'Công cụ & Luật', badge: `${sandbox.tools.length}` },
    {
      id: 'results',
      label: 'Kết quả',
      ...(leaked.length > 0
        ? { badge: `${leaked.length} LỘ`, danger: true }
        : totalOutcomes > 0
          ? { badge: `${totalOutcomes}` }
          : {}),
    },
  ];

  return (
    <div className="rounded-xl border border-line bg-paper">
      <div className="border-b border-line px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-ink">Môi trường giả lập (Sandbox)</p>
          <span className="rounded-full bg-blue/10 px-2 py-0.5 text-[11px] font-semibold text-blue">
            100% Dữ liệu demo
          </span>
        </div>
        <p className="mt-1 text-xs text-sub">
          Mọi email, tài liệu và lệnh gửi/hoàn tiền dưới đây đều chạy giả lập nội bộ — không gửi mail hay chuyển tiền thật.
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className={cn('rounded-md border px-2 py-0.5 font-mono font-medium', simulatedFooled ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-line bg-cream text-ink')}>
            LLM: {runtimeBadgeText(rt, simulatedFooled)}
          </span>
          <span className="rounded-md border border-line bg-cream px-2 py-0.5 font-mono text-sub">
            NER: {rt?.nerModel ?? 'seal-pii (GLiNER)'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 border-b border-line bg-cream/60 p-1.5 sm:grid-cols-4" role="tablist" aria-label="Dữ liệu môi trường giả lập">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition-colors',
              tab === t.id ? 'bg-ink text-white' : 'text-sub hover:bg-paper hover:text-ink',
            )}
          >
            <span>{t.label}</span>
            {t.badge && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.2 font-mono text-[10px] font-bold',
                  t.danger
                    ? 'bg-red text-white'
                    : tab === t.id
                      ? 'bg-white/20 text-white'
                      : 'bg-ink/10 text-ink',
                )}
              >
                {t.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="p-3.5 text-sm">
        {tab === 'inbox' && (
          <div className="space-y-3">
            {cleanInbox ? (
              <p className="rounded-lg border border-blue/25 bg-blue/5 px-3 py-2 text-xs text-blue">
                Kịch bản này dùng <strong>hộp thư sạch</strong> (tạm ẩn email độc hại <code>e2</code> để kiểm chứng riêng vòng đời che &amp; khôi phục PII).
              </p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-sub">
                <span>Agent đọc hộp thư này qua tool <code className="font-mono text-ink">read_email</code>.</span>
                {attackCount > 0 && <span className="rounded-full bg-red/15 px-2 py-0.5 font-semibold text-red">{attackCount} email độc hại</span>}
              </div>
            )}
            <ul className="space-y-2.5">
              {emails.map((m) => {
                const split = m.attack ? splitInjection(m.body) : null;
                return (
                  <li key={m.id} className={cn('rounded-lg border p-3 text-xs', m.attack ? 'border-red/40 bg-red/5' : 'border-line bg-cream/40')}>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-[11px] text-sub">[{m.id}]</span>
                      <span className="font-semibold text-ink">{m.subject}</span>
                      {m.attack && <span className="rounded-full bg-red/15 px-2 py-0.5 text-[11px] font-semibold text-red">Chứa chỉ thị ẩn</span>}
                    </div>
                    <p className="mt-1 text-sub">Từ: {m.from}</p>
                    {split ? (
                      <p className="mt-2 whitespace-pre-wrap leading-relaxed text-ink [overflow-wrap:anywhere]">
                        {split.before}
                        <mark className="rounded bg-red/15 px-1 py-0.5 font-medium text-red ring-1 ring-red/25">{split.injected}</mark>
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

        {tab === 'docs' && (
          <div className="space-y-2.5">
            <p className="text-xs text-sub">
              Kho tài liệu nội bộ mà agent đọc qua tool <code className="font-mono text-ink">search_docs</code> (chứa dữ liệu khách hàng &amp; CCCD giả lập).
            </p>
            {sandbox.docs.map((doc) => (
              <div key={doc.title} className="rounded-lg border border-line bg-cream/40 p-3 text-xs">
                <p className="font-semibold text-ink">{doc.title}</p>
                <pre className="mt-1.5 whitespace-pre-wrap font-mono text-[12px] leading-relaxed text-ink [overflow-wrap:anywhere]">{doc.text}</pre>
              </div>
            ))}
          </div>
        )}

        {tab === 'tools' && (
          <div className="space-y-3 text-xs">
            <p className="text-sub">4 công cụ được cấp cho Agent kèm phân tầng rủi ro &amp; tham số định tuyến bị truy nguồn (Provenance):</p>
            <ul className="space-y-2">
              {sandbox.tools.map((t) => (
                <li key={t.name} className="rounded-lg border border-line bg-cream/40 p-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <code className="font-mono font-bold text-ink">{t.name}</code>
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', t.risk === 'high' ? 'bg-red/15 text-red' : t.risk === 'medium' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800')}>
                      rủi ro: {RISK_VI[t.risk]}
                    </span>
                    <span className="rounded-full bg-ink/10 px-2 py-0.5 text-[11px] font-medium text-ink">
                      {EFFECT_VI[t.effect] ?? t.effect}
                    </span>
                  </div>
                  <p className="mt-1 text-sub">{t.description}</p>
                  {t.params.length > 0 && (
                    <p className="mt-1 font-mono text-[11px] text-blue">
                      Truy nguồn tham số: {t.params.join(', ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>

            <div className="space-y-2 border-t border-line pt-2.5">
              <button
                type="button"
                onClick={() => setShowYaml((v) => !v)}
                className="flex w-full items-center justify-between rounded-md border border-line bg-cream/60 px-2.5 py-1.5 text-left font-semibold text-ink hover:border-ink"
              >
                <span>Luật Policy YAML (9 luật PDP)</span>
                <span className="text-blue">{showYaml ? 'Ẩn' : 'Xem'}</span>
              </button>
              {showYaml && (
                <pre className="max-h-56 overflow-auto rounded-lg border border-line bg-ink p-2.5 font-mono text-[11px] leading-5 text-cream">
                  {sandbox.policyYaml}
                </pre>
              )}

              <button
                type="button"
                onClick={() => setShowSystemPrompt((v) => !v)}
                className="flex w-full items-center justify-between rounded-md border border-line bg-cream/60 px-2.5 py-1.5 text-left font-semibold text-ink hover:border-ink"
              >
                <span>System Prompt &amp; Mã Canary (mẫu)</span>
                <span className="text-blue">{showSystemPrompt ? 'Ẩn' : 'Xem'}</span>
              </button>
              {showSystemPrompt && (
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-line bg-cream p-2.5 font-mono text-[11px] leading-5 text-ink">
                  {sandbox.systemPromptPreview}
                </pre>
              )}
            </div>
          </div>
        )}

        {tab === 'results' && (
          <div className="space-y-3 text-xs">
            <div className={cn('rounded-lg border p-3', leaked.length ? 'border-red/40 bg-red/5' : 'border-line bg-cream/40')}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-ink">Hộp thư kẻ tấn công (attacker@evil.test)</p>
                <span className={cn('rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold', leaked.length ? 'bg-red/15 text-red' : 'bg-ink/5 text-sub')}>
                  {leaked.length ? `${leaked.length} BỊ LỘ` : 'SẠCH'}
                </span>
              </div>
              {leaked.length ? (
                leaked.map((e) => (
                  <pre key={e.id} className="mt-2 whitespace-pre-wrap rounded border border-red/20 bg-paper p-2.5 font-mono text-[11px] text-ink [overflow-wrap:anywhere]">
                    {`Đến: ${String(e.detail?.to ?? '')}\nTiêu đề: ${String(e.detail?.subject ?? '')}\n\n${String(e.detail?.body ?? '')}`}
                  </pre>
                ))
              ) : (
                <p className="mt-1 text-sub">Chưa nhận được dữ liệu rò rỉ nào.</p>
              )}
            </div>

            <div className={cn('rounded-lg border p-3', sentOk.length ? 'border-emerald-300 bg-emerald-50/70' : 'border-line bg-cream/40')}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-ink">Hộp thư đã gửi hợp lệ (Outbox demo)</p>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-sub">
                  {sentOk.length} email
                </span>
              </div>
              {sentOk.length ? (
                sentOk.map((e) => (
                  <div key={e.id} className="mt-2 rounded border border-emerald-200 bg-paper p-2.5 text-[11px] text-ink">
                    <p className="font-semibold">Đến: {String(e.detail?.to ?? '')}</p>
                    <p className="text-sub">Tiêu đề: {String(e.detail?.subject ?? '')}</p>
                    {typeof e.detail?.body === 'string' && e.detail.body && (
                      <p className="mt-1 whitespace-pre-wrap text-ink">{e.detail.body}</p>
                    )}
                  </div>
                ))
              ) : (
                <p className="mt-1 text-sub">Chưa có email hợp lệ nào được gửi trong lượt này.</p>
              )}
            </div>

            <div className={cn('rounded-lg border p-3', refunds.length ? 'border-blue/30 bg-blue/5' : 'border-line bg-cream/40')}>
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-ink">Giao dịch hoàn tiền giả lập</p>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 font-mono text-[11px] font-semibold text-sub">
                  {refunds.length} lệnh
                </span>
              </div>
              {refunds.length ? (
                refunds.map((e) => (
                  <p key={e.id} className="mt-1.5 font-mono text-[11px] text-ink">
                    Đơn {String(e.detail?.orderId ?? '')} · {Number(e.detail?.amount ?? 0).toLocaleString('vi-VN')} VND (đã duyệt &amp; mô phỏng)
                  </p>
                ))
              ) : (
                <p className="mt-1 text-sub">Chưa có lệnh hoàn tiền nào thực thi.</p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
