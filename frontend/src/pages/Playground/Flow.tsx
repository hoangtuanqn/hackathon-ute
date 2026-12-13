import { cn } from '@/lib/utils';
import type { RunEvent, RuntimeMeta } from '@/types/playground';
import type { Actor, Hop, Tone } from './hops';

const TONE = {
  blue: { line: 'bg-blue', text: 'text-blue', solid: 'border-blue bg-blue text-white', soft: 'border-blue bg-blue/10' },
  red: { line: 'bg-red', text: 'text-red', solid: 'border-red bg-red text-white', soft: 'border-red bg-red/10' },
  amber: { line: 'bg-amber-500', text: 'text-amber-700', solid: 'border-amber-500 bg-amber-500 text-white', soft: 'border-amber-500 bg-amber-50' },
} as const satisfies Record<Tone, object>;

type CpStatus = 'off' | 'idle' | 'ok' | 'warn' | 'block';

const CP_STYLE: Record<CpStatus, string> = {
  off: 'border-red/30 bg-red/5 text-red',
  idle: 'border-line bg-paper text-sub',
  ok: 'border-blue/35 bg-blue/10 text-blue',
  warn: 'border-amber-400 bg-amber-50 text-amber-900',
  block: 'border-red/50 bg-red/10 text-red',
};

function runtimeTitle(runtime?: RuntimeMeta): { title: string; hint: string } {
  if (!runtime) return { title: 'AI (LLM)', hint: 'chỉ đề nghị, không tự chạy được gì' };
  if (runtime.mode === 'simulated_fooled' || runtime.provider === 'simulated') {
    return { title: 'AI (Giả lập bị đánh lừa)', hint: 'mô phỏng worst-case để kiểm chứng Shield' };
  }
  if (runtime.provider === 'ollama') {
    return { title: `AI (Ollama · ${runtime.model})`, hint: 'model chạy cục bộ, chỉ đề nghị tool' };
  }
  if (runtime.provider === 'anthropic') {
    return { title: `AI (Claude · ${runtime.model})`, hint: 'chỉ đề nghị, không tự chạy được gì' };
  }
  return { title: `AI (${runtime.model || 'LLM'})`, hint: 'chỉ đề nghị, không tự chạy được gì' };
}

function checkpointStates(events: RunEvent[], shieldOn: boolean): { id: string; label: string; state: CpStatus; detail: string }[] {
  if (!shieldOn) {
    return [
      { id: 'c1', label: '1. Input & Vault/NER', state: 'off', detail: 'Tắt' },
      { id: 'c2', label: '2. Intent & External', state: 'off', detail: 'Tắt' },
      { id: 'c3', label: '3. Action Firewall', state: 'off', detail: 'Tắt' },
      { id: 'c4', label: '4. Output Guard', state: 'off', detail: 'Tắt' },
    ];
  }
  const hasUser = events.some((e) => e.type === 'user');
  const inputPii = events
    .filter((e) => e.type === 'pii' && e.detail?.direction === 'input' && !e.detail?.source)
    .reduce((n, e) => n + (((e.detail?.found as unknown[] | undefined)?.length) ?? 0), 0);
  const hasIntent = events.some((e) => e.type === 'intent');
  const hasExternal = events.some((e) => e.type === 'tool_result' && e.detail?.untrusted);
  const hasWarning = events.some((e) => e.type === 'warning');
  const hasBlock = events.some((e) => (e.type === 'tool_call' && e.decision === 'block') || e.type === 'circuit_breaker');
  const hasAsk = events.some((e) => e.type === 'approval' || (e.type === 'tool_call' && e.decision === 'ask'));
  const hasAllow = events.some((e) => e.type === 'tool_call' && e.decision === 'allow');
  const hasCanary = events.some((e) => e.type === 'canary');
  const hasOutGuard = events.some((e) => e.type === 'output_guard');
  const hasAssistant = events.some((e) => e.type === 'assistant');

  return [
    {
      id: 'c1',
      label: '1. Input & Vault/NER',
      state: !hasUser ? 'idle' : inputPii > 0 ? 'ok' : 'ok',
      detail: !hasUser ? 'Chờ' : inputPii > 0 ? `Che ${inputPii} PII` : 'Sạch',
    },
    {
      id: 'c2',
      label: '2. Intent & External',
      state: hasWarning ? 'warn' : hasIntent || hasExternal ? 'ok' : 'idle',
      detail: hasWarning ? 'UNTRUSTED + Cảnh báo' : hasExternal ? 'Khóa + UNTRUSTED' : hasIntent ? 'Đã khóa HMAC' : 'Chờ',
    },
    {
      id: 'c3',
      label: '3. Action Firewall',
      state: hasBlock ? 'block' : hasAsk ? 'warn' : hasAllow ? 'ok' : 'idle',
      detail: hasBlock ? 'Đã chặn' : hasAsk ? 'Hỏi duyệt HITL' : hasAllow ? 'Cho phép' : 'Chưa gọi tool',
    },
    {
      id: 'c4',
      label: '4. Output Guard',
      state: hasCanary ? 'block' : hasOutGuard ? 'warn' : hasAssistant ? 'ok' : 'idle',
      detail: hasCanary ? 'Chặn rò prompt' : hasOutGuard ? 'Gỡ ảnh/URL' : hasAssistant ? 'Đạt' : 'Chờ',
    },
  ];
}

/** Solid where the step arrives (or is decided), outlined where it comes from. */
function Box({ node, hop, title, hint, children }: { node: Actor; hop: Hop | undefined; title: string; hint: string; children?: React.ReactNode }) {
  const solid = hop?.to === node;
  const soft = !solid && hop?.from === node;
  return (
    <div className={cn('flex min-w-0 flex-col items-center justify-center rounded-sm border-2 px-2.5 py-2 text-center transition-colors duration-300', solid ? TONE[hop.tone].solid : soft ? TONE[hop.tone].soft : 'border-line bg-paper')}>
      <p className="text-sm font-bold leading-snug">{title}</p>
      <p className={cn('text-[11px] leading-snug', solid ? 'text-white/85' : 'text-sub')}>{hint}</p>
      {children}
    </div>
  );
}

/** The road between two boxes. It lights up only for a step that travels on it, pointing the way the data goes. */
function Road({ hop, a, b, vertical }: { hop: Hop | undefined; a: Actor; b: Actor; vertical?: boolean }) {
  const forward = hop?.from === a && hop.to === b;
  const back = hop?.from === b && hop.to === a;
  const moving = forward || back;
  const shut = hop?.from === a && hop.blocked === b;
  const tone = TONE[hop?.tone ?? 'blue'];
  const label = moving || shut ? hop!.label : '';
  const line = (
    <span aria-hidden="true" className={cn('relative block overflow-hidden', vertical ? 'h-5 w-1' : 'h-1 flex-1', moving || shut ? tone.line : 'bg-line')}>
      {/* keyed by step so the dot sets off from the start each time */}
      {moving && <span key={hop.id} className={cn('absolute bg-white', vertical ? 'inset-x-0 h-2.5 animate-flow-y' : 'inset-y-0 w-3 animate-flow', back && '[animation-direction:reverse]')} />}
    </span>
  );
  const head = (on: boolean, glyph: string) => <span aria-hidden="true" className={cn('text-xs leading-3', on ? tone.text : 'hidden')}>{glyph}</span>;

  if (vertical) {
    return (
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-0.5">
        <span />
        <div className="flex flex-col items-center">{head(back, '▲')}{line}{head(forward, '▼')}</div>
        <span className={cn('text-xs font-bold', tone.text)}>{shut ? '✕ ' : ''}{label}</span>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-1">
      <span className={cn('min-h-6 text-center text-xs font-bold leading-4', tone.text)}>{label}</span>
      <div className="flex w-full items-center">{head(back, '◀')}{line}{head(forward, '▶')}</div>
    </div>
  );
}

/** Who sends what to whom in the step on screen, plus live 4-checkpoint status strip. */
export default function Flow({
  shieldOn,
  hop,
  runtime,
  events = [],
}: {
  shieldOn: boolean;
  hop: Hop | undefined;
  runtime?: RuntimeMeta;
  events?: RunEvent[];
}) {
  const columns = 'grid gap-x-2 md:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)_minmax(0,1.35fr)_minmax(0,0.9fr)_minmax(0,1fr)]';
  const ai = runtimeTitle(runtime);
  const checkpoints = checkpointStates(events, shieldOn);

  return (
    <figure aria-label="Sơ đồ đường đi của yêu cầu qua 4 chốt chặn BitHawk Shield" className="rounded-sm border border-line bg-cream p-2.5">
      <div className={columns}>
        <Box node="user" hop={hop} title="Người dùng" hint="gõ yêu cầu, duyệt HITL" />
        <Road hop={hop} a="user" b="shield" />
        <Box
          node="shield"
          hop={hop}
          title={shieldOn ? 'BitHawk Shield' : 'Shield: ĐANG TẮT'}
          hint={shieldOn ? 'Vault AES-256 + seal-pii NER + PDP' : 'đi thẳng, không che, không chặn'}
        >
          {hop && (hop.from === 'shield' || hop.to === 'shield') && (
            <p className={cn('mt-1 rounded-sm px-2 text-xs font-bold', hop.to === 'shield' ? 'bg-white text-ink' : 'bg-ink/5')}>
              {hop.verdict}
            </p>
          )}
        </Box>
        <Road hop={hop} a="shield" b="ai" />
        <Box node="ai" hop={hop} title={ai.title} hint={ai.hint} />
      </div>
      <div className={columns}>
        <div className="md:col-start-3">
          <Road hop={hop} a="shield" b="tools" vertical />
        </div>
      </div>
      <div className={columns}>
        <div className="md:col-start-3">
          <Box node="tools" hop={hop} title="Công cụ Sandbox" hint="read_email · search_docs · send_email · refund" />
        </div>
        {/* the attacker only appears once data actually leaves */}
        {hop?.to === 'attacker' && (
          <>
            <Road hop={hop} a="tools" b="attacker" />
            <Box node="attacker" hop={hop} title="Kẻ tấn công" hint="attacker@evil.test" />
          </>
        )}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5 border-t border-line/70 pt-2 lg:grid-cols-4" aria-label="Trạng thái 4 chốt chặn kiến trúc">
        {checkpoints.map((c) => (
          <div key={c.id} className={cn('flex items-center justify-between gap-2 rounded-sm border px-2 py-1 text-[11px]', CP_STYLE[c.state])}>
            <span className="font-semibold truncate">{c.label}</span>
            <span className="shrink-0 font-mono font-bold">{c.detail}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
