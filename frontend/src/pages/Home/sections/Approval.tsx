import { useState } from 'react';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';

const points = ['Every hold comes with a plain-language reason', 'Every choice is written to the audit log', 'Also works with Lark'];

interface Decision {
  status: 'approved' | 'rejected';
  message: string;
}

export default function Approval() {
  const [decision, setDecision] = useState<Decision | null>(null);
  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <div className="grid items-center gap-14 lg:grid-cols-2">
        <div>
          <SectionHeading label="§ 05 — Human in the loop" title="Risky actions go straight to a reviewer" />
          <p className="mt-5 max-w-md text-lg text-sub">A Telegram message states what the agent is trying to do and why it was held. One tap to approve or reject.</p>
          <ul className="mt-8 space-y-3 text-sub">{points.map((p) => <li key={p} className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue" />{p}</li>)}</ul>
        </div>
        <Reveal className="mx-auto w-full max-w-sm rounded-3xl border border-line bg-[#eef2f6] p-4 shadow-[0_12px_32px_-18px_rgba(15,23,42,.18)]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-sub"><span className="grid h-7 w-7 place-items-center rounded-full bg-blue text-white">B</span>BitHawk Bot</div>
          <div className="rounded-2xl rounded-tl-sm bg-paper p-4 text-[15px]">
            <p className="font-semibold text-red">Approval needed: send email</p>
            <p className="mt-2 text-sub">Agent <b className="text-ink">support-agent</b> wants to email <b className="text-ink">x@unknown.io</b>.</p>
            <p className="mt-2 rounded-lg bg-cream p-3 text-[13px] leading-relaxed text-sub">Reason: this address appears only in an untrusted email, not in the user's request.</p>
            {decision ? (
              <div className="animate-rise mt-3 flex items-center justify-between gap-3 rounded-lg bg-ink px-3 py-2.5 text-[13px] text-cream">
                <span className="flex items-center gap-2">
                  <span className={decision.status === 'rejected' ? 'h-2 w-2 shrink-0 rounded-full bg-coral' : 'h-2 w-2 shrink-0 rounded-full bg-sky'} />
                  {decision.message}
                </span>
                <button
                  type="button"
                  onClick={() => setDecision(null)}
                  className="shrink-0 rounded border border-white/20 px-2.5 py-0.5 font-mono text-xs text-white/80 transition-colors hover:border-white/50 hover:text-cream"
                >
                  Reset
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDecision({ status: 'approved', message: 'Approved. The action ran and was logged.' })} className="h-10 rounded-lg bg-cream text-[15px] font-semibold transition-colors hover:bg-line active:scale-95">Approve</button>
                <button type="button" onClick={() => setDecision({ status: 'rejected', message: 'Rejected. The action was blocked and logged.' })} className="h-10 rounded-lg bg-red text-[15px] font-semibold text-white transition-[filter,transform] hover:brightness-110 active:scale-95">Reject</button>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
