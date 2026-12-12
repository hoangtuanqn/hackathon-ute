import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { riskCheckRequest } from '@/api-requests/risk.requests';
import OwaspTags from '@/components/OwaspTags';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import StatusPill, { type PillKind } from '@/components/ui/StatusPill';
import { cn } from '@/lib/utils';
import type { Risk, RiskResult, ToolForm } from '@/types/risk';
import { errorMessage } from '@/utils/apiError';

type ToolRow = ToolForm & { _id: string };

let rowSeq = 0;
const nextRowId = () => `tool-${++rowSeq}`;

const blank = (): ToolRow => ({
  _id: nextRowId(),
  name: '',
  readsUntrusted: false,
  readsSensitive: false,
  egress: false,
  destructive: false,
  financial: false,
  runsCode: false,
  params: '',
  allowed: '',
});

const tool = (name: string, f: Partial<ToolForm>): ToolRow => ({ ...blank(), name, ...f });

const createExample = (): ToolRow[] => [
  tool('read_email', { readsUntrusted: true }),
  tool('search_docs', { readsSensitive: true }),
  tool('send_email', { egress: true, params: 'to' }),
  tool('refund', { financial: true, params: 'orderId, amount' }),
];

const FLAGS: [keyof ToolForm, string][] = [
  ['readsUntrusted', 'Đọc email, web bên ngoài'],
  ['readsSensitive', 'Đọc dữ liệu nhạy cảm'],
  ['egress', 'Gửi dữ liệu ra ngoài'],
  ['financial', 'Chuyển tiền / hoàn tiền'],
  ['destructive', 'Xóa / sửa dữ liệu'],
  ['runsCode', 'Chạy mã hoặc lệnh'],
];

const LEVEL: Record<Risk, { label: string; kind: PillKind }> = {
  high: { label: 'Cao', kind: 'bad' },
  medium: { label: 'Trung bình', kind: 'ask' },
  low: { label: 'Thấp', kind: 'ok' },
};

const TOOL_NAME_RE = /^[\w.-]{1,64}$/;
const MAX_LIST_ITEMS = 10;
const MAX_ITEM_LEN = 100;
const parseCsv = (raw: string) => raw.split(',').map((s) => s.trim()).filter(Boolean);

const inputBase = 'h-9 w-full rounded-lg border bg-white px-3 text-sm text-ink outline-none transition-colors';
const inputCls = (invalid?: boolean) => cn(inputBase, invalid ? 'border-red focus:border-red' : 'border-line focus:border-ink');

function validateList(raw: string, label: string): string {
  const items = parseCsv(raw);
  if (items.length > MAX_LIST_ITEMS) return `Tối đa ${MAX_LIST_ITEMS} ${label} (hiện có ${items.length}).`;
  if (items.some((x) => x.length > MAX_ITEM_LEN)) return `Mỗi ${label} tối đa ${MAX_ITEM_LEN} ký tự.`;
  return '';
}

export default function RiskCheck() {
  const [tools, setTools] = useState<ToolRow[]>(createExample);
  const [result, setResult] = useState<RiskResult | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'error'>('idle');
  const copyTimerRef = useRef<number | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
  }, []);

  const markDirty = () => {
    if (result) setStale(true);
    if (error) setError('');
  };

  const patch = (id: string, p: Partial<ToolForm>) => {
    setTools((ts) => ts.map((t) => (t._id === id ? { ...t, ...p } : t)));
    markDirty();
  };

  const removeTool = (id: string) => {
    setTools((ts) => ts.filter((t) => t._id !== id));
    markDirty();
  };

  const addTool = () => {
    setTools((ts) => (ts.length < 30 ? [...ts, blank()] : ts));
    markDirty();
  };

  const resetExample = () => {
    setTools(createExample());
    setResult(null);
    setStale(false);
    setError('');
  };

  // Pre-compute duplicate names and per-row validation errors so issues surface inline before submit.
  const nameCounts = new Map<string, number>();
  for (const t of tools) {
    const trimmed = t.name.trim();
    if (trimmed) nameCounts.set(trimmed, (nameCounts.get(trimmed) ?? 0) + 1);
  }

  const rowErrors = tools.map((t) => {
    const trimmed = t.name.trim();
    let name = '';
    if (!trimmed) name = 'Nhập tên tool (chỉ chữ, số, _ . -).';
    else if (!TOOL_NAME_RE.test(trimmed)) name = 'Tên tool chỉ gồm chữ, số, dấu _ . - (tối đa 64 ký tự).';
    else if ((nameCounts.get(trimmed) ?? 0) > 1) name = 'Tên tool bị trùng — đặt tên khác để tránh ghi đè.';

    return {
      name,
      params: validateList(t.params, 'tham số'),
      allowed: validateList(t.allowed, 'đích được phép'),
    };
  });

  const hasRowErrors = rowErrors.some((e) => e.name || e.params || e.allowed);
  const valid = tools.length > 0 && !hasRowErrors;

  const run = async () => {
    if (!valid) return;
    setBusy(true);
    setError('');
    try {
      const payload: ToolForm[] = tools.map(({ _id: _ignore, ...rest }) => ({ ...rest, name: rest.name.trim() }));
      setResult(await riskCheckRequest(payload));
      setStale(false);
      // On stacked mobile layouts, bring the freshly rendered result into view below the sticky header.
      if (window.matchMedia('(max-width: 1023px)').matches) {
        requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      }
    } catch (err) {
      if (axios.isAxiosError(err) && err.response?.status === 400) {
        const detail = (err.response.data as { message?: string } | undefined)?.message;
        setError(detail ? `Dữ liệu khai báo chưa hợp lệ: ${detail}` : 'Dữ liệu khai báo chưa hợp lệ. Kiểm tra lại các trường bị đánh dấu đỏ.');
      } else {
        setError(errorMessage(err));
      }
    } finally {
      setBusy(false);
    }
  };

  const scheduleCopyReset = () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopyState('idle'), 1800);
  };

  const copy = () => {
    if (!result) return;
    if (!navigator.clipboard?.writeText) {
      setCopyState('error');
      scheduleCopyReset();
      return;
    }
    void navigator.clipboard
      .writeText(result.policyYaml)
      .then(() => {
        setCopyState('copied');
        scheduleCopyReset();
      })
      .catch(() => {
        setCopyState('error');
        scheduleCopyReset();
      });
  };

  const downloadPolicy = () => {
    if (!result) return;
    const blob = new Blob([result.policyYaml], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'bithawk-policy.yaml';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader title="Quét rủi ro agent" subtitle="Khai báo các tool của agent. Nhận điểm rủi ro, mục OWASP liên quan và một policy gợi ý để dán vào Shield." />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {tools.map((t, i) => {
            const err = rowErrors[i];
            return (
              <Card key={t._id}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <input
                      aria-label="Tên tool"
                      aria-invalid={Boolean(err.name)}
                      className={cn(inputCls(Boolean(err.name)), 'font-mono')}
                      placeholder="ten_tool"
                      value={t.name}
                      onChange={(e) => patch(t._id, { name: e.target.value })}
                    />
                    {err.name && <p className="mt-1 text-xs text-red">{err.name}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label="Xóa tool"
                    onClick={() => removeTool(t._id)}
                    className="h-9 shrink-0 rounded-lg px-3 text-sm text-sub transition-colors hover:bg-ink/5 hover:text-ink"
                  >
                    Xóa
                  </button>
                </div>

                <div className="mt-3.5 grid gap-x-4 gap-y-2 sm:grid-cols-2">
                  {FLAGS.map(([k, label]) => (
                    <label key={k} className="flex cursor-pointer select-none items-start gap-2.5 text-sm leading-snug text-ink">
                      <input
                        type="checkbox"
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-blue"
                        checked={Boolean(t[k])}
                        onChange={(e) => patch(t._id, { [k]: e.target.checked })}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-[13px] font-medium text-sub">Tham số cần kiểm tra</label>
                    <input
                      aria-label="Tham số quyết định đích"
                      aria-invalid={Boolean(err.params)}
                      className={inputCls(Boolean(err.params))}
                      placeholder="vd: to, amount"
                      value={t.params}
                      onChange={(e) => patch(t._id, { params: e.target.value })}
                    />
                    {err.params && <p className="mt-1 text-xs text-red">{err.params}</p>}
                  </div>
                  <div>
                    <label className="mb-1.5 block text-[13px] font-medium text-sub">Đích được phép (tùy chọn)</label>
                    <input
                      aria-label="Đích được phép"
                      aria-invalid={Boolean(err.allowed)}
                      className={inputCls(Boolean(err.allowed))}
                      placeholder="vd: @congty.vn"
                      value={t.allowed}
                      onChange={(e) => patch(t._id, { allowed: e.target.value })}
                    />
                    {err.allowed && <p className="mt-1 text-xs text-red">{err.allowed}</p>}
                  </div>
                </div>
              </Card>
            );
          })}

          <div className="flex flex-wrap items-center gap-3">
            <Button size="md" variant="outline" onClick={addTool} disabled={tools.length >= 30}>Thêm tool</Button>
            <Button size="md" variant="outline" onClick={resetExample}>Dùng ví dụ</Button>
            <Button size="md" onClick={() => void run()} disabled={!valid || busy}>
              {busy ? 'Đang phân tích…' : result && stale ? 'Phân tích lại' : 'Phân tích'}
            </Button>
          </div>
          {tools.length === 0 && (
            <p className="text-xs text-sub">Thêm ít nhất 1 tool để chạy quét rủi ro.</p>
          )}
          {tools.length > 0 && hasRowErrors && (
            <p className="text-xs text-red">Vui lòng sửa các trường được đánh dấu đỏ trước khi phân tích.</p>
          )}
          {error && <p role="alert" className="text-sm text-red">{error}</p>}
        </div>

        <div ref={resultRef} className="scroll-mt-20 space-y-4 lg:sticky lg:top-6 lg:self-start" aria-live="polite">
          {!result ? (
            <Card>
              <p className="text-sm text-sub">
                Kết quả hiện ở đây. Danh sách tool mẫu là một agent hỗ trợ khách hàng đủ ba điều kiện nguy hiểm: đọc email lạ, đọc dữ liệu khách và gửi ra ngoài.
              </p>
            </Card>
          ) : (
            <>
              {stale && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  <span>Danh sách tool đã thay đổi — kết quả bên dưới có thể đã cũ.</span>
                  <Button size="md" variant="outline" onClick={() => void run()} disabled={!valid || busy} className="shrink-0 bg-white">
                    Phân tích lại
                  </Button>
                </div>
              )}

              <Card>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-sub">Điểm rủi ro</p>
                    <p className="font-display text-4xl font-semibold tabular-nums text-ink">
                      {result.score}
                      <span className="text-lg text-sub">/100</span>
                    </p>
                  </div>
                  <StatusPill surface="light" kind={LEVEL[result.level].kind}>{LEVEL[result.level].label}</StatusPill>
                </div>
                <dl className="mt-4 space-y-1.5 text-sm">
                  {([
                    ['Nội dung không tin cậy', result.legs.untrusted],
                    ['Dữ liệu nhạy cảm', result.legs.sensitive],
                    ['Đường đi ra ngoài', result.legs.external],
                  ] as const).map(([label, names]) => (
                    <div key={label} className="flex justify-between gap-4">
                      <dt className="text-sub">{label}</dt>
                      <dd className="text-right font-mono text-xs text-ink">{names.length ? names.join(', ') : '—'}</dd>
                    </div>
                  ))}
                </dl>
              </Card>

              <Card title={`Phát hiện (${result.findings.length})`}>
                {result.findings.length === 0 && (
                  <p className="text-sm leading-relaxed text-sub">Không có cảnh báo với khai báo hiện tại. Kết quả chỉ dựa trên những gì bạn khai báo.</p>
                )}
                <ul className="divide-y divide-line">
                  {result.findings.map((f) => (
                    <li key={f.id} className="py-4 text-sm first:pt-0 last:pb-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill surface="light" kind={LEVEL[f.severity].kind}>{LEVEL[f.severity].label}</StatusPill>
                        <OwaspTags ids={f.owasp} />
                      </div>
                      <p className="mt-2 font-semibold leading-snug text-ink">{f.title}</p>
                      <p className="mt-1.5 leading-relaxed text-sub">{f.why}</p>
                      <p className="mt-2 leading-relaxed text-ink">
                        <span className="font-medium">Cách khắc phục: </span>
                        {f.fix}
                      </p>
                    </li>
                  ))}
                </ul>
              </Card>

              <Card
                title="Policy gợi ý"
                action={(
                  <div className="flex flex-wrap gap-2">
                    <Button size="md" variant="outline" onClick={downloadPolicy}>Tải policy.yaml</Button>
                    <Button size="md" variant="outline" onClick={copy}>
                      {copyState === 'copied' ? 'Đã chép' : copyState === 'error' ? 'Chép thất bại' : 'Sao chép'}
                    </Button>
                  </div>
                )}
              >
                <pre className="max-h-[440px] overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-ink p-4 font-mono text-[13px] leading-6 text-cream">
                  {result.policyYaml}
                </pre>
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
