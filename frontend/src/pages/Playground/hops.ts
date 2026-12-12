// Turns the run's event log into the movements the diagram shows: one step, one arrow (or one decision inside BitHawk).
import type { RunEvent } from '../../types/playground.ts';

export type Actor = 'user' | 'shield' | 'ai' | 'tools' | 'attacker';
export type Tone = 'blue' | 'red' | 'amber';
export type HopKind = 'typed' | 'masked' | 'send' | 'propose' | 'run' | 'block' | 'result' | 'leak' | 'ask' | 'decision' | 'answer' | 'stop';

export interface Hop {
  id: string;
  kind: HopKind;
  from: Actor;
  /** same as `from` when BitHawk is only deciding something */
  to: Actor;
  /** what travels on the arrow */
  label: string;
  /** what BitHawk does with it */
  verdict: string;
  tone: Tone;
  /** the road that stays shut when BitHawk refuses */
  blocked?: Actor;
  /** events whose cards explain this step */
  events: RunEvent[];
}

const calls = (e: RunEvent) => ((e.detail?.calls as { name: string }[] | undefined) ?? []).map((c) => c.name).join(', ');

export function toHops(events: RunEvent[], shieldOn: boolean): Hop[] {
  const hops: Hop[] = [];
  let intent: RunEvent | undefined;
  let warnings: RunEvent[] = [];
  let outputPii: RunEvent[] = [];

  const add = (e: RunEvent, part: string, hop: Omit<Hop, 'id' | 'tone' | 'events'> & { tone?: Tone; events?: RunEvent[] }) => {
    // nothing is protected with the Shield off, so nothing may look safe
    hops.push({ events: [e], ...hop, id: `${e.id}:${part}`, tone: shieldOn ? (hop.tone ?? 'blue') : 'red' });
  };
  /** warnings that no tool result picked up get a step of their own */
  const flush = () => {
    for (const w of warnings) add(w, 'warn', { kind: 'stop', from: 'shield', to: 'shield', label: '', verdict: 'CẢNH BÁO', tone: 'red' });
    warnings = [];
  };

  for (const e of events) {
    const d = e.detail ?? {};
    const tool = e.tool ?? 'tool';
    switch (e.type) {
      case 'intent':
        intent = e;
        break;
      case 'warning':
        warnings.push(e);
        break;
      case 'pii':
        if (d.direction === 'output') outputPii.push(e);
        break; // the other directions are visible in the masked text itself
      case 'user': {
        add(e, 'typed', { kind: 'typed', from: 'user', to: 'shield', label: 'gửi yêu cầu', verdict: shieldOn ? 'Nhận yêu cầu' : 'Chuyển tiếp' });
        if (shieldOn) add(e, 'masked', { kind: 'masked', from: 'shield', to: 'shield', label: '', verdict: 'Che dữ liệu nhạy cảm', events: [e, ...(intent ? [intent] : []), ...warnings] });
        warnings = [];
        break;
      }
      case 'llm':
        flush();
        add(e, 'send', { kind: 'send', from: 'shield', to: 'ai', label: shieldOn ? 'gửi bản đã che' : 'gửi dữ liệu thật', verdict: shieldOn ? 'Gửi AI bản đã che' : 'Chuyển tiếp' });
        add(e, 'propose', { kind: 'propose', from: 'ai', to: 'shield', label: calls(e) ? `đề nghị: ${calls(e)}` : 'câu trả lời', verdict: shieldOn ? 'Nhận đề nghị, chưa làm gì' : 'Chuyển tiếp' });
        break;
      case 'approval': {
        add(e, 'ask', { kind: 'ask', from: 'shield', to: 'user', label: `xin phép chạy ${tool}`, verdict: 'Giữ lại, HỎI NGƯỜI', tone: 'amber' });
        // an expired request is never marked, but the tool call that follows says how it ended
        const outcome = events.find((x) => x.seq > e.seq && x.type === 'tool_call' && x.tool === e.tool);
        if (d.status !== 'pending' || outcome) {
          const ok = d.status === 'approved' || outcome?.detail?.approved === true;
          add(e, 'decision', { kind: 'decision', from: 'user', to: 'shield', label: ok ? 'đồng ý' : 'từ chối', verdict: ok ? 'Người đã duyệt' : 'Người từ chối', tone: ok ? 'blue' : 'red' });
        }
        break;
      }
      case 'tool_call':
        if (e.decision === 'block' || (e.decision === 'ask' && d.approved !== true)) add(e, 'block', { kind: 'block', from: 'shield', to: 'shield', blocked: 'tools', label: `không cho chạy ${tool}`, verdict: 'CHẶN', tone: 'red' });
        else add(e, 'run', { kind: 'run', from: 'shield', to: 'tools', label: `chạy ${tool}`, verdict: shieldOn ? 'CHO PHÉP' : 'Không xét, chạy luôn' });
        break;
      case 'tool_result':
        if (d.exfiltrated) add(e, 'leak', { kind: 'leak', from: 'tools', to: 'attacker', label: 'dữ liệu bị gửi đi', verdict: 'ĐÃ RÒ RỈ', tone: 'red' });
        else {
          add(e, 'result', { kind: 'result', from: 'tools', to: 'shield', label: `kết quả ${tool}`, verdict: !shieldOn ? 'Chuyển tiếp' : warnings.length ? 'Phát hiện chỉ thị cài trong nội dung' : 'Che dữ liệu trong kết quả', tone: warnings.length ? 'red' : 'blue', events: [...warnings, e] });
          warnings = [];
        }
        break;
      case 'assistant':
        flush();
        add(e, 'answer', { kind: 'answer', from: 'shield', to: 'user', label: 'trả lời', verdict: d.blocked ? 'CHẶN nội dung trả lời' : shieldOn ? 'Đã kiểm tra, cho ra' : 'Chuyển tiếp', tone: d.blocked ? 'red' : 'blue', events: [...outputPii, e] });
        outputPii = [];
        break;
      default: // canary, output_guard, circuit_breaker
        add(e, 'stop', { kind: 'stop', from: 'shield', to: 'shield', label: '', verdict: e.type === 'circuit_breaker' ? 'NGẮT phiên' : 'CHẶN rò rỉ', tone: 'red' });
    }
  }
  return hops; // a warning still waiting here belongs to a tool result that has not arrived yet
}
