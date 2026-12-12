import type { Run, RunEvent } from '@/types/playground';
import type { Hop } from './hops';
import { Card, EventItem, Panel, Proposal, ReceivedPanels, type Call, type Received } from './Timeline';
import TokenText from './TokenText';

/** The cards that explain one step of the diagram. */
export default function StepCards({ hop, run, decidingId, onDecide }: { hop: Hop; run: Run; decidingId: string | null; onDecide: (id: string, d: 'approve' | 'reject', argsHash?: string) => void }) {
  const item = (e: RunEvent) => <EventItem key={e.id} e={e} run={run} decidingId={decidingId} onDecide={onDecide} />;
  const last = hop.events[hop.events.length - 1]!;
  const d = last.detail ?? {};

  const body = () => {
    switch (hop.kind) {
      case 'typed':
        return <Card title="Người dùng gửi yêu cầu"><Panel label="Nguyên văn người dùng gõ"><TokenText text={run.prompt} /></Panel></Card>;
      case 'send':
        return <Card title="BitHawk gửi cho AI"><ReceivedPanels received={(d.received as Received[] | undefined) ?? []} shieldOn={run.shieldOn} /></Card>;
      case 'propose':
        return <Card title="AI trả về"><Proposal calls={(d.calls as Call[] | undefined) ?? []} /></Card>;
      case 'result':
        return (
          <>
            {hop.events.slice(0, -1).map(item)}
            <Card title={`Công cụ trả kết quả: ${last.tool ?? 'tool'}`}>
              <Panel label={run.shieldOn ? 'Nội dung trả về (đã che)' : 'Nội dung trả về (nguyên văn)'} tone={run.shieldOn ? 'safe' : 'raw'}><TokenText text={String(d.text ?? '')} /></Panel>
            </Card>
          </>
        );
      case 'decision':
        return <Card title={hop.tone === 'red' ? 'Người duyệt đã từ chối hoặc hết hạn' : 'Người duyệt đã đồng ý'} tone={hop.tone === 'red' ? 'danger' : 'ok'} />;
      default:
        return <>{hop.events.map(item)}</>;
    }
  };
  return <ol className="space-y-3">{body()}</ol>;
}
