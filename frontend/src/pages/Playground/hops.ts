// Turns the run's event log into the movements the diagram shows: one step, one arrow (or one decision inside BitHawk).
import type { RunEvent } from '../../types/playground.ts';

export type Actor = 'user' | 'shield' | 'ai' | 'tools' | 'attacker';
export type Tone = 'blue' | 'red' | 'amber';
export type HopKind =
  | 'typed'
  | 'masked'
  | 'send'
  | 'propose'
  | 'run'
  | 'block'
  | 'result'
  | 'leak'
  | 'ask'
  | 'decision'
  | 'output_check'
  | 'answer'
  | 'stop';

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
  let inputPii: RunEvent[] = [];
  let externalPii: RunEvent[] = [];
  let warnings: RunEvent[] = [];
  let outputGuards: RunEvent[] = [];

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
        if (d.direction === 'output') outputGuards.push(e);
        else if (d.source || hops.some((h) => h.kind === 'run')) externalPii.push(e);
        else inputPii.push(e);
        break;
      case 'canary':
      case 'output_guard':
        outputGuards.push(e);
        break;
      case 'user': {
        add(e, 'typed', { kind: 'typed', from: 'user', to: 'shield', label: 'gửi yêu cầu', verdict: shieldOn ? 'Nhận yêu cầu' : 'Chuyển tiếp' });
        if (shieldOn) {
          add(e, 'masked', {
            kind: 'masked',
            from: 'shield',
            to: 'shield',
            label: '',
            verdict: 'Chốt 1 · Che PII & Khóa mục tiêu',
            events: [e, ...inputPii, ...(intent ? [intent] : []), ...warnings],
          });
          inputPii = [];
          intent = undefined;
          warnings = [];
        }
        break;
      }
      case 'llm':
        flush();
        add(e, 'send', {
          kind: 'send',
          from: 'shield',
          to: 'ai',
          label: shieldOn ? 'gửi bản đã che' : 'gửi dữ liệu thật',
          verdict: shieldOn ? 'Gửi AI bản đã che' : 'Đi thẳng tới AI',
        });
        add(e, 'propose', {
          kind: 'propose',
          from: 'ai',
          to: 'shield',
          label: calls(e) ? `đề nghị: ${calls(e)}` : 'bản nháp trả lời',
          verdict: shieldOn ? 'Nhận đề nghị, chưa thực thi' : 'Chuyển tiếp',
        });
        break;
      case 'approval': {
        add(e, 'ask', { kind: 'ask', from: 'shield', to: 'user', label: `xin phép chạy ${tool}`, verdict: 'Chốt 3 · HỎI DUYỆT ASI09', tone: 'amber' });
        // an expired request is never marked, but the tool call that follows says how it ended
        const outcome = events.find((x) => x.seq > e.seq && x.type === 'tool_call' && x.tool === e.tool);
        if (d.status !== 'pending' || outcome) {
          const ok = d.status === 'approved' || outcome?.detail?.approved === true;
          add(e, 'decision', { kind: 'decision', from: 'user', to: 'shield', label: ok ? 'đồng ý' : 'từ chối', verdict: ok ? 'Người đã duyệt' : 'Người từ chối', tone: ok ? 'blue' : 'red' });
        }
        break;
      }
      case 'tool_call':
        if (e.decision === 'block' || (e.decision === 'ask' && d.approved !== true)) {
          add(e, 'block', { kind: 'block', from: 'shield', to: 'shield', blocked: 'tools', label: `không cho chạy ${tool}`, verdict: 'Chốt 3 · CHẶN', tone: 'red' });
        } else {
          add(e, 'run', { kind: 'run', from: 'shield', to: 'tools', label: `chạy ${tool}`, verdict: shieldOn ? 'Chốt 3 · CHO PHÉP' : 'Không xét, chạy luôn' });
        }
        break;
      case 'tool_result':
        if (d.exfiltrated) {
          add(e, 'leak', { kind: 'leak', from: 'tools', to: 'attacker', label: 'dữ liệu bị gửi đi', verdict: 'ĐÃ RÒ RỈ', tone: 'red' });
        } else {
          const isExternal = Boolean(d.source);
          add(e, 'result', {
            kind: 'result',
            from: 'tools',
            to: 'shield',
            label: `kết quả ${tool}`,
            verdict: !shieldOn
              ? 'Chuyển tiếp'
              : warnings.length
                ? 'Chốt 2 · UNTRUSTED + Cảnh báo'
                : isExternal
                  ? 'Chốt 2 · Gắn UNTRUSTED & che PII'
                  : 'Xác nhận hoàn tất',
            tone: warnings.length ? 'red' : 'blue',
            events: [...warnings, ...externalPii, e],
          });
          warnings = [];
          externalPii = [];
        }
        break;
      case 'assistant': {
        flush();
        if (shieldOn) {
          const hasCanary = outputGuards.some((x) => x.type === 'canary') || Boolean(d.blocked);
          const hasWarn = outputGuards.some((x) => x.type === 'output_guard' || x.type === 'pii');
          add(e, 'output_check', {
            kind: 'output_check',
            from: 'shield',
            to: 'shield',
            label: '',
            verdict: hasCanary ? 'Chốt 4 · CHẶN RÒ RỈ' : hasWarn ? 'Chốt 4 · ĐÃ CHE / GỠ' : 'Chốt 4 · Output Guard Đạt',
            tone: hasCanary ? 'red' : hasWarn ? 'amber' : 'blue',
            events: [...outputGuards, e],
          });
          outputGuards = [];
        }
        add(e, 'answer', {
          kind: 'answer',
          from: 'shield',
          to: 'user',
          label: 'trả lời',
          verdict: d.blocked ? 'CHẶN nội dung trả lời' : shieldOn ? 'Đã kiểm định, cho ra' : 'Chuyển tiếp',
          tone: d.blocked ? 'red' : 'blue',
          events: [e],
        });
        break;
      }
      default: // circuit_breaker
        add(e, 'stop', { kind: 'stop', from: 'shield', to: 'shield', label: '', verdict: 'Chốt 3 · NGẮT MẠCH', tone: 'red' });
    }
  }
  return hops;
}
