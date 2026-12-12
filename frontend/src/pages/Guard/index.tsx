import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { createGuardApiRequest, guardApisRequest, guardDemoRequest, removeGuardApiRequest, saveGuardRoutesRequest } from '@/api-requests/guard.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import CopyButton from '@/components/ui/CopyButton';
import PageHeader from '@/components/ui/PageHeader';
import type { GuardApi, GuardDemoKit, GuardSample } from '@/types/guard';
import { errorMessage } from '@/utils/apiError';
import Tester from './Tester';

const INPUT = 'mt-1 w-full rounded-lg border border-line bg-paper p-2.5 text-sm font-normal text-ink focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/25 focus-visible:outline-none';
const EMPTY = { name: '', baseUrl: '', jwtSecret: '', samples: '' };

/** Top-level field names of the sample responses on the same route: what a person can choose to hide. */
function fieldsOf(samples: GuardSample[], method: string, known: string[]) {
  const seen = samples.filter((s) => s.method === method).flatMap((s) => (s.response && typeof s.response === 'object' ? Object.keys(Array.isArray(s.response) ? (s.response[0] ?? {}) : s.response) : []));
  return [...new Set([...seen, ...known])];
}

export default function Guard() {
  const [demo, setDemo] = useState<GuardDemoKit>();
  const [apis, setApis] = useState<GuardApi[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [created, setCreated] = useState<(GuardApi & { samples: GuardSample[] }) | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fail = (e: unknown) => setError(errorMessage(e));
  const refresh = () => guardApisRequest().then(setApis).catch(fail);
  useEffect(() => {
    guardDemoRequest().then(setDemo).catch(fail);
    void guardApisRequest().then(setApis).catch(fail);
  }, []);

  const fillDemo = () => demo && setForm({ name: 'Shop mẫu', baseUrl: demo.baseUrl, jwtSecret: demo.jwtSecret, samples: JSON.stringify(demo.samples, null, 2) });

  const create = async () => {
    setError('');
    let samples: GuardSample[];
    try {
      samples = JSON.parse(form.samples) as GuardSample[];
      if (!Array.isArray(samples)) throw new Error();
    } catch {
      return setError('Mẫu request/response phải là một mảng JSON hợp lệ.');
    }
    setBusy(true);
    try {
      const api = await createGuardApiRequest({ name: form.name, baseUrl: form.baseUrl, ...(form.jwtSecret && { jwtSecret: form.jwtSecret }), samples });
      setCreated({ ...api, samples });
      setSaved(true);
      await refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (index: number, field: string) => {
    setSaved(false);
    setCreated((c) => c && { ...c, routes: c.routes.map((r, i) => (i !== index ? r : { ...r, sensitive: r.sensitive.includes(field) ? r.sensitive.filter((f) => f !== field) : [...r.sensitive, field] })) });
  };
  const save = async () => {
    if (!created) return;
    try {
      await saveGuardRoutesRequest(created.id, created.routes);
      setSaved(true);
    } catch (e) {
      fail(e);
    }
  };
  const remove = async (id: string) => {
    try {
      await removeGuardApiRequest(id);
      if (created?.id === id) setCreated(null);
      await refresh();
    } catch (e) {
      fail(e);
    }
  };

  const text = (key: keyof typeof EMPTY, label: string, placeholder: string) => (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <input className={INPUT} value={form[key]} placeholder={placeholder} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );

  return (
    <>
      <PageHeader title="Bảo vệ API" subtitle="Đặt Guard đứng trước API của bạn: chặn xem dữ liệu người khác, chặn field lạ, che dữ liệu nhạy cảm." />
      <div className="space-y-6">
        {error && <p role="alert" className="rounded-lg bg-red/10 px-3.5 py-2 text-sm text-red">{error}</p>}

        <Card title="1. Khai báo API" action={<Button size="md" variant="outline" onClick={fillDemo} disabled={!demo}>Dùng API mẫu có lỗ hổng</Button>}>
          <div className="grid gap-3 sm:grid-cols-2">
            {text('name', 'Tên', 'Shop API')}
            {text('baseUrl', 'Địa chỉ API (https)', 'https://api.shop.vn')}
          </div>
          <div className="mt-3">{text('jwtSecret', 'JWT secret HS256 (không bắt buộc, cần để chặn xem dữ liệu người khác)', 'ít nhất 16 ký tự')}</div>
          <label className="mt-3 block text-sm font-semibold text-ink">
            Request và response mẫu
            <textarea rows={8} className={`${INPUT} font-mono text-[13px] leading-relaxed`} value={form.samples} onChange={(e) => setForm({ ...form, samples: e.target.value })} placeholder='[{"method":"GET","path":"/orders/123","response":{"userId":"u1","phone":"0912345678"}}]' />
          </label>
          <div className="mt-3">
            <Button size="md" onClick={() => void create()} disabled={busy || !form.name || !form.baseUrl || !form.samples}>{busy ? 'Đang tạo…' : 'Tạo Guard'}</Button>
          </div>
        </Card>

        {created && (
          <Card title="2. Kiểm tra cấu hình Guard đề xuất">
            <div className="rounded-lg border border-blue/20 bg-blue/[.05] p-3.5 text-sm text-ink">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 flex-1">
                  <span className="font-semibold">API ID:</span>{' '}
                  <code className="inline-block rounded-md border border-line bg-paper px-2 py-0.5 font-mono text-[13px] font-semibold text-ink [overflow-wrap:anywhere]">{created.id}</code>
                </span>
                <CopyButton text={created.id} />
              </div>
              <span className="mt-1.5 block text-[13px] text-sub">Trong app của bạn, gọi <code className="font-mono [overflow-wrap:anywhere]">/api/v1/guard/proxy/{created.id}/...</code> kèm header <code className="font-mono">x-api-key</code>. Tạo key ở trang <Link to="/api-keys" className="font-semibold text-blue hover:underline">API Keys</Link>.</span>
            </div>
            {created.routes.map((r, i) => (
              <fieldset key={`${r.method} ${r.path}`} className="mt-4">
                <legend className="font-mono text-sm font-semibold text-ink">{r.method} {r.path}</legend>
                <p className="mt-1 text-[13px] text-sub">
                  Chủ sở hữu: {r.ownerField ?? 'không kiểm tra'}
                  {r.body && ` · Chỉ nhận field: ${Object.entries(r.body).map(([k, t]) => `${k} (${t})`).join(', ')}`}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                  {fieldsOf(created.samples, r.method, r.sensitive).filter((f) => f !== r.ownerField).map((f) => (
                    <label key={f} className="flex items-center gap-1.5 text-sm text-ink">
                      <input type="checkbox" checked={r.sensitive.includes(f)} onChange={() => toggle(i, f)} /> Che {f}
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="mt-4"><Button size="md" variant="outline" onClick={() => void save()} disabled={saved}>{saved ? 'Đã lưu' : 'Lưu cấu hình'}</Button></div>
          </Card>
        )}

        {created && demo && created.baseUrl === demo.baseUrl && <Tester key={created.id} demo={demo} apiId={created.id} />}

        {apis.length > 0 && (
          <Card title="API đã khai báo">
            <ul className="divide-y divide-line text-sm">
              {apis.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate text-ink">{a.name} <span className="text-sub">· {a.baseUrl} · {a.routes.length} route · ID <code className="font-mono">{a.id}</code></span></span>
                  <button type="button" onClick={() => void remove(a.id)} className="text-sm font-semibold text-red hover:underline">Xoá</button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
