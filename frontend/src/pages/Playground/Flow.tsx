import { cn } from '@/lib/utils';
import type { Actor, Hop, Tone } from './hops';

const TONE = {
  blue: { line: 'bg-blue', text: 'text-blue', solid: 'border-blue bg-blue text-white', soft: 'border-blue bg-blue/10' },
  red: { line: 'bg-red', text: 'text-red', solid: 'border-red bg-red text-white', soft: 'border-red bg-red/10' },
  amber: { line: 'bg-amber-500', text: 'text-amber-700', solid: 'border-amber-500 bg-amber-500 text-white', soft: 'border-amber-500 bg-amber-50' },
} as const satisfies Record<Tone, object>;

/** Solid where the step arrives (or is decided), outlined where it comes from. */
function Box({ node, hop, title, hint, children }: { node: Actor; hop: Hop | undefined; title: string; hint: string; children?: React.ReactNode }) {
  const solid = hop?.to === node;
  const soft = !solid && hop?.from === node;
  return (
    <div className={cn('flex min-w-0 flex-col items-center justify-center rounded-sm border-2 px-3 py-2 text-center transition-colors duration-300', solid ? TONE[hop.tone].solid : soft ? TONE[hop.tone].soft : 'border-line bg-paper')}>
      <p className="text-[15px] font-bold">{title}</p>
      <p className={cn('text-xs leading-snug', solid ? 'text-white/85' : 'text-sub')}>{hint}</p>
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
    <span aria-hidden="true" className={cn('relative block overflow-hidden', vertical ? 'h-7 w-1' : 'h-1 flex-1', moving || shut ? tone.line : 'bg-line')}>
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
      <span className={cn('min-h-8 text-center text-xs font-bold leading-4', tone.text)}>{label}</span>
      <div className="flex w-full items-center">{head(back, '◀')}{line}{head(forward, '▶')}</div>
    </div>
  );
}

/** Who sends what to whom in the step on screen. */
export default function Flow({ shieldOn, hop }: { shieldOn: boolean; hop: Hop | undefined }) {
  const columns = 'grid gap-x-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)]';
  return (
    <figure aria-label="Sơ đồ đường đi của yêu cầu qua BitHawk" className="rounded-sm border border-line bg-cream p-2">
      <div className={columns}>
        <Box node="user" hop={hop} title="Người dùng" hint="gõ yêu cầu, duyệt khi được hỏi" />
        <Road hop={hop} a="user" b="shield" />
        <Box node="shield" hop={hop} title={shieldOn ? 'BitHawk Shield' : 'Shield: ĐANG TẮT'} hint={shieldOn ? 'đứng giữa, mọi thứ đều đi qua đây' : 'không che, không chặn'}>
          {hop && (hop.from === 'shield' || hop.to === 'shield') && <p className={cn('mt-1 rounded-sm px-2 text-sm font-bold', hop.to === 'shield' ? 'bg-white text-ink' : 'bg-ink/5')}>{hop.verdict}</p>}
        </Box>
        <Road hop={hop} a="shield" b="ai" />
        <Box node="ai" hop={hop} title="AI (LLM trên cloud)" hint="chỉ đề nghị, không tự chạy được gì" />
      </div>
      <div className={columns}>
        <div className="md:col-start-3">
          <Road hop={hop} a="shield" b="tools" vertical />
        </div>
      </div>
      <div className={columns}>
        <div className="md:col-start-3">
          <Box node="tools" hop={hop} title="Công cụ của công ty" hint="đọc email · tra tài liệu · gửi email · hoàn tiền" />
        </div>
        {/* the attacker only appears once data actually leaves */}
        {hop?.to === 'attacker' && (
          <>
            <Road hop={hop} a="tools" b="attacker" />
            <Box node="attacker" hop={hop} title="Kẻ tấn công" hint="bên ngoài công ty" />
          </>
        )}
      </div>
    </figure>
  );
}
