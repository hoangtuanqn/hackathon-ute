import { cn } from '@/lib/utils';
import type { RunEvent } from '@/types/playground';

type Tone = 'blue' | 'red' | 'amber';
type Node = 'user' | 'shield' | 'ai' | 'tools';
interface Frame {
  /** the road in use */
  edge?: 'user' | 'ai' | 'tools';
  /** true when data travels towards BitHawk */
  inbound?: boolean;
  tone: Tone;
  label: string;
  verdict: string;
  at: Node[];
}

const names = (v: unknown) => (Array.isArray(v) ? (v as { name?: string }[]).map((c) => c.name).join(', ') : '');

/** Who is talking to whom in one step. */
function frameOf(e: RunEvent, shieldOn: boolean): Frame {
  const d = e.detail ?? {};
  const tool = e.tool ?? 'tool';
  switch (e.type) {
    case 'intent':
    case 'pii':
    case 'user':
    case 'warning':
      return { edge: 'user', inbound: true, tone: shieldOn ? 'blue' : 'red', label: 'gửi yêu cầu', verdict: shieldOn ? 'Che dữ liệu nhạy cảm' : 'Chuyển thẳng, không kiểm tra', at: ['user', 'shield'] };
    case 'llm':
      return { edge: 'ai', tone: shieldOn ? 'blue' : 'red', label: names(d.calls) ? `AI đề nghị: ${names(d.calls)}` : 'AI soạn câu trả lời', verdict: shieldOn ? 'Chỉ gửi AI bản đã che' : 'Gửi AI dữ liệu thật', at: ['shield', 'ai'] };
    case 'tool_call': {
      const blocked = e.decision === 'block' || (e.decision === 'ask' && d.approved === false);
      if (blocked) return { edge: 'tools', tone: 'red', label: `✕ không cho chạy ${tool}`, verdict: 'CHẶN', at: ['shield'] };
      return { edge: 'tools', tone: shieldOn ? 'blue' : 'red', label: `chạy ${tool}`, verdict: !shieldOn ? 'Không ai xét, chạy luôn' : d.approved ? 'Người đã duyệt: CHO PHÉP' : 'CHO PHÉP', at: ['shield', 'tools'] };
    }
    case 'approval':
      return { edge: 'user', tone: 'amber', label: `xin phép chạy ${tool}`, verdict: d.status === 'pending' ? 'Giữ lại, HỎI NGƯỜI' : d.status === 'approved' ? 'Người đã duyệt' : 'Người từ chối', at: ['user', 'shield'] };
    case 'tool_result':
      return { edge: 'tools', tone: 'red', label: 'dữ liệu bị gửi ra ngoài', verdict: 'ĐÃ RÒ RỈ', at: ['tools'] };
    case 'assistant':
      return { edge: 'user', tone: d.blocked ? 'red' : 'blue', label: 'trả lời', verdict: d.blocked ? 'CHẶN câu trả lời' : shieldOn ? 'Kiểm tra lần cuối' : 'Chuyển thẳng', at: ['shield', 'user'] };
    default:
      return { tone: 'red', label: '', verdict: e.type === 'circuit_breaker' ? 'NGẮT phiên' : 'CHẶN rò rỉ', at: ['shield'] };
  }
}

const TONE = {
  blue: { line: 'bg-blue', text: 'text-blue', box: 'border-blue bg-blue text-white' },
  red: { line: 'bg-red', text: 'text-red', box: 'border-red bg-red text-white' },
  amber: { line: 'bg-amber-500', text: 'text-amber-700', box: 'border-amber-500 bg-amber-500 text-white' },
} as const;

function Box({ title, hint, frame, node, running, children }: { title: string; hint: string; frame: Frame | null; node: Node; running: boolean; children?: React.ReactNode }) {
  const on = frame?.at.includes(node);
  return (
    <div className={cn('flex min-w-0 flex-col items-center justify-center rounded-sm border-2 px-3 py-2 text-center transition-colors duration-500', on ? TONE[frame!.tone].box : 'border-line bg-paper', on && running && 'animate-pulse')}>
      <p className="text-[15px] font-bold">{title}</p>
      <p className={cn('text-xs leading-snug', on ? 'text-white/85' : 'text-sub')}>{hint}</p>
      {children}
    </div>
  );
}

/** An arrow with a dot travelling along it while this road is in use. */
function Road({ frame, edge, towards, vertical }: { frame: Frame | null; edge: Frame['edge']; towards: 'left' | 'right'; vertical?: boolean }) {
  const on = frame?.edge === edge;
  const tone = TONE[frame?.tone ?? 'blue'];
  if (vertical) {
    return (
      <div className="flex items-center justify-center gap-2">
        <span aria-hidden="true" className={cn('h-4 w-0.5', on ? tone.line : 'bg-line')} />
        <span className={cn('min-h-4 text-xs font-bold', on ? tone.text : 'text-transparent')}>{on ? `↓ ${frame?.label}` : "·"}</span>
      </div>
    );
  }
  // inbound means towards BitHawk, which sits on the right of the person and on the left of the model
  const right = frame?.inbound ? towards === 'right' : towards === 'left';
  const both = on && edge === 'ai';
  return (
    <div className="flex min-w-0 flex-col items-center justify-center gap-1 py-1">
      <span className={cn('min-h-8 text-center text-xs font-bold leading-4', on ? tone.text : 'text-transparent')}>{on ? frame?.label : "·"}</span>
      <div className="flex w-full items-center">
        <span aria-hidden="true" className={cn('text-xs', on && (both || !right) ? tone.text : 'text-transparent')}>◀</span>
        <span aria-hidden="true" className={cn('relative h-1 flex-1 overflow-hidden', on ? tone.line : 'bg-line')}>
          {on && <span className={cn('absolute inset-y-0 w-3 animate-flow bg-white', !right && !both && '[animation-direction:reverse]')} />}
        </span>
        <span aria-hidden="true" className={cn('text-xs', on && (both || right) ? tone.text : 'text-transparent')}>▶</span>
      </div>
    </div>
  );
}

/** Who sends what to whom. `last` is the newest step on screen; null before the first run. */
export default function Flow({ shieldOn, last, running }: { shieldOn: boolean; last: RunEvent | null | undefined; running: boolean }) {
  const step = last ? frameOf(last, shieldOn) : null;
  // nothing is protected with the Shield off, so nothing may look safe
  const frame: Frame | null = step && !shieldOn ? { ...step, tone: 'red' } : step;
  const shieldActive = frame?.at.includes('shield');
  return (
    <figure aria-label="Sơ đồ đường đi của yêu cầu qua BitHawk" className="rounded-sm border border-line bg-cream p-2">
      <div className="grid gap-x-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_minmax(0,1.1fr)_minmax(0,1fr)]">
        <Box title="Người dùng" hint="gõ yêu cầu, duyệt khi được hỏi" node="user" frame={frame} running={running} />
        <Road frame={frame} edge="user" towards="right" />
        <Box title={shieldOn ? 'BitHawk Shield' : 'BitHawk: ĐANG TẮT'} hint={shieldOn ? 'đứng giữa, mọi thứ đều đi qua đây' : 'không che, không chặn'} node="shield" frame={frame} running={running}>
          {frame && <p className={cn('mt-1 rounded-sm px-2 text-sm font-bold', shieldActive ? 'bg-white text-ink' : 'bg-ink/5')}>{frame.verdict}</p>}
        </Box>
        <Road frame={frame} edge="ai" towards="left" />
        <Box title="AI (LLM trên cloud)" hint="chỉ đề nghị, không tự chạy được gì" node="ai" frame={frame} running={running} />
      </div>
      <div className="md:mx-auto md:w-1/3">
        <Road frame={frame} edge="tools" towards="right" vertical />
        <Box title="Công cụ của công ty" hint="đọc email · tra tài liệu · gửi email · hoàn tiền" node="tools" frame={frame} running={running} />
      </div>
      {!shieldOn && <figcaption className="mt-2 text-center text-xs font-bold text-red">Shield tắt: yêu cầu đi thẳng từ người dùng tới AI và công cụ.</figcaption>}
    </figure>
  );
}
