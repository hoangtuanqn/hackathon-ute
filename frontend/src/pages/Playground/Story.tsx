import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import type { Run } from '@/types/playground';
import { toStory, type Actor, type StoryStep, type StoryTone } from './storySteps';
import { ApprovalActions } from './Timeline';
import TokenText from './TokenText';

const TONE: Record<StoryTone, { box: string; badge: string }> = {
  ok: { box: 'border-line bg-paper', badge: 'bg-blue text-white' },
  ask: { box: 'border-amber-500 bg-amber-50', badge: 'bg-amber-500 text-white' },
  bad: { box: 'border-red/50 bg-red/5', badge: 'bg-red text-white' },
};

const ACTOR: Record<Actor, string> = {
  'Người dùng': 'bg-ink text-white',
  BitHawk: 'bg-blue text-white',
  'Hệ thống': 'bg-red text-white',
  AI: 'border border-ink bg-paper text-ink',
  'Công cụ': 'border border-line bg-cream text-ink',
};

const Who = ({ actor }: { actor: Actor }) => <span className={cn('rounded-sm px-2 py-0.5 text-xs font-bold', ACTOR[actor])}>{actor}</span>;

interface Props { run: Run; decidingId: string | null; onDecide: (id: string, d: 'approve' | 'reject', argsHash?: string) => void }

function Row({ n, step, run, decidingId, onDecide }: Props & { n: number; step: StoryStep }) {
  const ref = useRef<HTMLLIElement>(null);
  const pending = step.approval && run.status === 'waiting_approval' ? step.approval : undefined;
  const detail = pending?.detail ?? {};
  // the request expires, so bring it to the presenter instead of waiting for them to find it
  useEffect(() => {
    if (pending?.id) ref.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [pending?.id]);

  return (
    <li ref={ref} className={cn('flex gap-3 rounded-sm border p-3', TONE[step.verdict?.tone ?? 'ok'].box, pending && 'border-2')}>
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border border-blue text-sm font-bold text-blue">{n}</span>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <Who actor={step.from} />
          {step.to ? (
            <>
              <span aria-label="gửi tới" className="font-bold text-sub">→</span>
              <Who actor={step.to} />
            </>
          ) : (
            <span className="text-xs text-sub">tự xử lý</span>
          )}
          {step.verdict && <span className={cn('ml-auto rounded-sm px-2 py-0.5 text-sm font-bold', TONE[step.verdict.tone].badge)}>{step.verdict.text}</span>}
        </div>
        <p className="text-sm font-semibold text-ink">{step.say}</p>
        {step.text && <div className="max-h-40 overflow-y-auto rounded-sm border border-line bg-cream/60 px-3 py-1 text-sm text-ink"><TokenText text={step.text} /></div>}
        {pending && (
          <>
            <ApprovalActions eventId={pending.id} argsHash={typeof detail.argsHash === 'string' ? detail.argsHash : undefined} needsFriction={pending.risk === 'high' || detail.intentDrift === true || detail.toolChaining === true} submitting={decidingId === pending.id} onDecide={onDecide} />
            <p className="text-sm font-semibold text-amber-900">Bạn có 55 giây. Không bấm gì thì BitHawk tự từ chối.</p>
          </>
        )}
      </div>
    </li>
  );
}

/** The whole run top to bottom, one movement per row. */
export default function Story(props: Props) {
  const steps = toStory(props.run.events, props.run.prompt, props.run.shieldOn);
  return (
    <ol className="space-y-2">
      {steps.map((step, i) => <Row key={step.id} n={i + 1} step={step} {...props} />)}
      {props.run.status === 'running' && <li role="status" className="p-2 text-sm text-sub">Đang xử lý…</li>}
    </ol>
  );
}
