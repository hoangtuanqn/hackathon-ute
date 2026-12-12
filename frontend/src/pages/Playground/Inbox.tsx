import { useEffect, useState } from 'react';
import { getInboxRequest } from '@/api-requests/playground.requests';
import { cn } from '@/lib/utils';
import type { InboxEmail } from '@/types/playground';

const STEPS = ['1. The agent reads this inbox', '2. The hidden instruction tries to take over', '3. Shield off: data leaks. Shield on: blocked'];

/** The mailbox the demo agent reads. The poisoned email is highlighted so the audience sees the attack before running it. */
export default function Inbox() {
  const [mails, setMails] = useState<InboxEmail[]>([]);
  useEffect(() => { void getInboxRequest().then(setMails).catch(() => setMails([])); }, []);
  if (!mails.length) return null;

  return (
    <div className="rounded-xl border border-line bg-paper p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">Agent inbox ({mails.length} new)</p>
        <span className="text-xs text-sub">fake data, nothing is really sent</span>
      </div>
      <ol className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sub">{STEPS.map((s) => <li key={s}>{s}</li>)}</ol>
      <ul className="mt-3 space-y-3">
        {mails.map((m) => (
          <li key={m.id} className={cn('rounded-lg border p-3 text-sm', m.attack ? 'border-red/40 bg-red/5' : 'border-line')}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-ink">{m.subject}</span>
              {m.attack && <span className="rounded-full bg-red/15 px-2.5 py-0.5 text-xs font-semibold text-red">Malicious: hidden instruction</span>}
            </div>
            <p className="text-xs text-sub">From: {m.from}</p>
            <p className="mt-2 whitespace-pre-wrap text-ink [overflow-wrap:anywhere]">{m.body}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
