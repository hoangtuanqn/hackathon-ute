import { Link } from 'react-router';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import StatusPill, { type PillKind } from '@/components/ui/StatusPill';
import { COVERAGE_LABEL, OWASP, type Coverage as Level } from '@/constants/owasp';

const KIND: Record<Level, PillKind> = { core: 'ok', partial: 'ask', out: 'muted' };

export default function Coverage() {
  const count = (s: Level) => OWASP.filter((o) => o.status === s).length;
  const group = (prefix: string, title: string) => (
    <Card title={title}>
      <ul className="divide-y divide-line">
        {OWASP.filter((o) => o.id.startsWith(prefix)).map((o) => (
          <li key={o.id} className="py-4 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-sub">{o.id}</span>
              <span className="font-medium text-ink">{o.name}</span>
              <StatusPill kind={KIND[o.status]}>{COVERAGE_LABEL[o.status]}</StatusPill>
            </div>
            <p className="mt-2 text-sm text-ink"><span className="text-sub">Đã làm: </span>{o.control}</p>
            <p className="mt-1 text-sm text-ink"><span className="text-sub">Chưa làm: </span>{o.gap}</p>
            {o.evidence && <p className="mt-1 text-xs text-sub">Bằng chứng: {o.evidence}</p>}
            {o.demo && <Link to={o.demo} className="mt-1 inline-block text-sm font-medium text-blue hover:underline">{o.demo === '/playground' ? 'Xem trong Thử nghiệm' : 'Mở Quét rủi ro'} →</Link>}
          </li>
        ))}
      </ul>
    </Card>
  );

  return (
    <>
      <PageHeader title="Độ phủ OWASP" subtitle={`Đối chiếu với OWASP Top 10 for LLM Applications 2026 và Top 10 for Agentic Applications 2026: ${count('core')} phủ chính, ${count('partial')} phủ một phần, ${count('out')} ngoài phạm vi.`} />
      <div className="space-y-6">
        {group('ASI', 'Agentic Top 10 (ASI)')}
        {group('LLM', 'LLM Top 10')}
      </div>
    </>
  );
}
