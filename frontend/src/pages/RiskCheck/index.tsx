import { useState } from 'react';
import { riskCheckRequest } from '@/api-requests/risk.requests';
import OwaspTags from '@/components/OwaspTags';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import StatusPill, { type PillKind } from '@/components/ui/StatusPill';
import type { Risk, RiskResult, ToolForm } from '@/types/risk';

const blank = (): ToolForm => ({ name: '', readsUntrusted: false, readsSensitive: false, egress: false, destructive: false, financial: false, runsCode: false, params: '', allowed: '' });
const tool = (name: string, f: Partial<ToolForm>): ToolForm => ({ ...blank(), name, ...f });

const EXAMPLE: ToolForm[] = [
  tool('read_email', { readsUntrusted: true }),
  tool('search_docs', { readsSensitive: true }),
  tool('send_email', { egress: true, params: 'to' }),
  tool('refund', { financial: true, params: 'orderId, amount' }),
];

const FLAGS: [keyof ToolForm, string][] = [
  ['readsUntrusted', 'Đọc nội dung ngoài (email, web)'],
  ['readsSensitive', 'Đọc dữ liệu nhạy cảm'],
  ['egress', 'Gửi dữ liệu ra ngoài'],
  ['financial', 'Chuyển tiền / hoàn tiền'],
  ['destructive', 'Xóa / sửa dữ liệu'],
  ['runsCode', 'Chạy mã hoặc lệnh'],
];
const LEVEL: Record<Risk, { label: string; kind: PillKind }> = { high: { label: 'Cao', kind: 'bad' }, medium: { label: 'Trung bình', kind: 'ask' }, low: { label: 'Thấp', kind: 'ok' } };
const input = 'h-9 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-ink';

export default function RiskCheck() {
  const [tools, setTools] = useState<ToolForm[]>(EXAMPLE);
  const [result, setResult] = useState<RiskResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const patch = (i: number, p: Partial<ToolForm>) => setTools((ts) => ts.map((t, j) => (j === i ? { ...t, ...p } : t)));
  const valid = tools.length > 0 && tools.every((t) => /^[\w.-]{1,64}$/.test(t.name));

  const run = async () => {
    setBusy(true);
    setError('');
    try {
      setResult(await riskCheckRequest(tools));
    } catch {
      setError('Không phân tích được. Kiểm tra tên tool (chỉ chữ, số, _ . -) rồi thử lại.');
    } finally {
      setBusy(false);
    }
  };

  const copy = () => {
    if (!result) return;
    void navigator.clipboard.writeText(result.policyYaml).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <>
      <PageHeader title="Quét rủi ro agent" subtitle="Khai báo các tool của agent. Nhận điểm rủi ro, mục OWASP liên quan và một policy gợi ý để dán vào Shield." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {tools.map((t, i) => (
            <Card key={i}>
              <div className="flex items-center gap-2">
                <input aria-label="Tên tool" className={`${input} font-mono`} placeholder="ten_tool" value={t.name} onChange={(e) => patch(i, { name: e.target.value })} />
                <button type="button" aria-label="Xóa tool" onClick={() => setTools((ts) => ts.filter((_, j) => j !== i))} className="h-9 shrink-0 rounded-lg px-3 text-sm text-sub hover:bg-ink/5">Xóa</button>
              </div>
              <div className="mt-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
                {FLAGS.map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 text-sm text-ink">
                    <input type="checkbox" checked={Boolean(t[k])} onChange={(e) => patch(i, { [k]: e.target.checked })} />
                    {label}
                  </label>
                ))}
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <input aria-label="Tham số quyết định đích" className={input} placeholder="Tham số cần kiểm tra: to, amount" value={t.params} onChange={(e) => patch(i, { params: e.target.value })} />
                <input aria-label="Đích được phép" className={input} placeholder="Đích được phép: @congty.vn" value={t.allowed} onChange={(e) => patch(i, { allowed: e.target.value })} />
              </div>
            </Card>
          ))}
          <div className="flex flex-wrap gap-3">
            <Button size="md" variant="outline" onClick={() => setTools((ts) => (ts.length < 30 ? [...ts, blank()] : ts))}>Thêm tool</Button>
            <Button size="md" variant="outline" onClick={() => { setTools(EXAMPLE); setResult(null); }}>Dùng ví dụ</Button>
            <Button size="md" onClick={() => void run()} disabled={!valid || busy}>{busy ? 'Đang phân tích…' : 'Phân tích'}</Button>
          </div>
          {error && <p role="alert" className="text-sm text-red">{error}</p>}
        </div>

        <div className="space-y-4" aria-live="polite">
          {!result ? (
            <Card><p className="text-sm text-sub">Kết quả hiện ở đây. Ví dụ bên trái là một agent hỗ trợ khách hàng đủ ba điều kiện nguy hiểm: đọc email lạ, đọc dữ liệu khách và gửi ra ngoài.</p></Card>
          ) : (
            <>
              <Card>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-sub">Điểm rủi ro</p>
                    <p className="font-display text-4xl font-semibold tabular-nums text-ink">{result.score}<span className="text-lg text-sub">/100</span></p>
                  </div>
                  <StatusPill kind={LEVEL[result.level].kind}>{LEVEL[result.level].label}</StatusPill>
                </div>
                <dl className="mt-4 space-y-1.5 text-sm">
                  {([['Nội dung không tin cậy', result.legs.untrusted], ['Dữ liệu nhạy cảm', result.legs.sensitive], ['Đường đi ra ngoài', result.legs.external]] as const).map(([label, names]) => (
                    <div key={label} className="flex justify-between gap-4"><dt className="text-sub">{label}</dt><dd className="text-right font-mono text-xs text-ink">{names.length ? names.join(', ') : '—'}</dd></div>
                  ))}
                </dl>
              </Card>
              <Card title={`Phát hiện (${result.findings.length})`}>
                {result.findings.length === 0 && <p className="text-sm text-sub">Không có cảnh báo với khai báo hiện tại. Kết quả chỉ dựa trên những gì bạn khai báo.</p>}
                <ul className="space-y-4">
                  {result.findings.map((f) => (
                    <li key={f.id} className="text-sm">
                      <div className="flex flex-wrap items-center gap-2"><StatusPill kind={LEVEL[f.severity].kind}>{LEVEL[f.severity].label}</StatusPill><OwaspTags ids={f.owasp} /></div>
                      <p className="mt-1.5 font-medium text-ink">{f.title}</p>
                      <p className="mt-1 text-sub">{f.why}</p>
                      <p className="mt-1 text-ink"><span className="font-medium">Cách khắc phục: </span>{f.fix}</p>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Policy gợi ý" action={<Button size="md" variant="outline" onClick={copy}>{copied ? 'Đã chép' : 'Sao chép'}</Button>}>
                <pre className="max-h-72 overflow-auto rounded-lg bg-ink p-4 font-mono text-xs leading-relaxed text-cream">{result.policyYaml}</pre>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
