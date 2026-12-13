import type { OutputCheckDetail, Run, RunEvent } from '@/types/playground';
import type { Hop } from './hops';
import { buildOutputCheckSummary } from './storySteps';
import { Card, EventItem, Panel, Proposal, ReceivedPanels, type Call, type Received } from './Timeline';
import TokenText from './TokenText';

/** The cards that explain one step of the diagram. */
export default function StepCards({
  hop,
  run,
  decidingId,
  onDecide,
}: {
  hop: Hop;
  run: Run;
  decidingId?: string | null;
  onDecide?: (id: string, d: 'approve' | 'reject', argsHash?: string) => void;
}) {
  const item = (e: RunEvent) => <EventItem key={e.id} e={e} run={run} decidingId={decidingId} onDecide={onDecide} />;
  const last = hop.events[hop.events.length - 1]!;
  const d = last.detail ?? {};

  const body = () => {
    switch (hop.kind) {
      case 'typed':
        return (
          <Card title="Người dùng gửi yêu cầu">
            <Panel label="Nguyên văn người dùng gõ">
              <TokenText text={run.prompt} />
            </Panel>
          </Card>
        );
      case 'send':
        return (
          <Card title={run.shieldOn ? 'BitHawk gửi cho AI' : 'Hệ thống gửi thẳng cho AI (Shield TẮT)'} tone={run.shieldOn ? 'plain' : 'danger'}>
            <ReceivedPanels received={(d.received as Received[] | undefined) ?? []} shieldOn={run.shieldOn} />
          </Card>
        );
      case 'propose':
        return (
          <Card title="AI trả về">
            <Proposal calls={(d.calls as Call[] | undefined) ?? []} answer={typeof d.answer === 'string' ? d.answer : undefined} />
          </Card>
        );
      case 'result': {
        const isExternal = Boolean(d.source);
        const sent = Boolean(d.sent);
        const refunded = Boolean(d.refunded);
        return (
          <>
            {hop.events.slice(0, -1).map(item)}
            <Card
              title={
                isExternal && run.shieldOn
                  ? `Chốt 2 · External Guard xử lý kết quả ${last.tool ?? 'tool'} (gắn UNTRUSTED & che PII)`
                  : `Công cụ hoàn tất: ${last.tool ?? 'tool'}`
              }
              tone={sent || refunded ? 'ok' : 'plain'}
            >
              {isExternal && run.shieldOn ? (
                <p className="mb-2 text-xs text-sub">
                  Công cụ trả dữ liệu thật về máy chủ; BitHawk đánh dấu phiên đã đọc nguồn ngoài (<strong>UNTRUSTED</strong>) và thay toàn bộ PII bằng mã Vault trước khi chuyển tiếp sang AI ở bước kế tiếp.
                </p>
              ) : null}
              {String(d.text ?? '') && (
                <Panel
                  label={
                    isExternal
                      ? run.shieldOn
                        ? 'Bản đã che bởi BitHawk (sẵn sàng bọc thẻ dữ liệu ngoài)'
                        : 'Dữ liệu nguyên văn từ công cụ (không che)'
                      : 'Xác nhận thực thi (dữ liệu giả lập)'
                  }
                  tone={run.shieldOn ? 'safe' : 'raw'}
                >
                  <TokenText text={String(d.text ?? '')} />
                </Panel>
              )}
            </Card>
          </>
        );
      }
      case 'output_check': {
        const guards = hop.events.slice(0, -1);
        const found = {
          canary: guards.some((e) => e.type === 'canary') || Boolean(d.blocked),
          links: guards.filter((e) => e.type === 'output_guard').reduce((n, e) => n + (typeof e.detail?.count === 'number' ? e.detail.count : 1), 0),
          kinds: guards.filter((e) => e.type === 'pii').flatMap((e) => ((e.detail?.found as { type: string }[] | undefined) ?? []).map((f) => f.type)),
        };
        const oc = d.outputCheck as OutputCheckDetail | undefined;
        const summary = buildOutputCheckSummary(found, typeof d.draftText === 'string' ? d.draftText : '', oc);
        const tone = summary.verdict?.tone === 'bad' ? 'danger' : summary.verdict?.tone === 'ask' ? 'warn' : 'ok';
        return (
          <>
            {guards.map(item)}
            <Card title={summary.say} tone={tone}>
              {summary.text && (
                <Panel label="Kết quả kiểm định đầu ra" tone={tone === 'danger' ? 'raw' : 'safe'}>
                  <p className="whitespace-pre-wrap leading-6">{summary.text}</p>
                </Panel>
              )}
            </Card>
          </>
        );
      }
      case 'decision':
        return <Card title={hop.tone === 'red' ? 'Người duyệt đã từ chối hoặc hết hạn (60s)' : 'Người duyệt đã đồng ý (1 lần)'} tone={hop.tone === 'red' ? 'danger' : 'ok'} />;
      default:
        return <>{hop.events.map(item)}</>;
    }
  };
  return <ol className="space-y-3">{body()}</ol>;
}
