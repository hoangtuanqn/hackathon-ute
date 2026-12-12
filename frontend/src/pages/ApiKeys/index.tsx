import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { apiKeysRequest, apiStatsRequest, createApiKeyRequest, removeApiKeyRequest, setApiKeyStatusRequest } from '@/api-requests/apiKey.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import CopyButton from '@/components/ui/CopyButton';
import Modal from '@/components/ui/Modal';
import PageHeader from '@/components/ui/PageHeader';
import StatusPill from '@/components/ui/StatusPill';
import Switch from '@/components/ui/Switch';
import type { ApiKey, ApiKeyOverview, ApiStats } from '@/types/apiKey';
import { errorMessage } from '@/utils/apiError';
import Stats from './Stats';

const INPUT = 'mt-1 w-full rounded-lg border border-line bg-paper p-2.5 text-sm font-normal text-ink focus-visible:border-blue focus-visible:ring-2 focus-visible:ring-blue/25 focus-visible:outline-none';
const date = (v: string | null, empty: string) => (v ? new Date(v).toLocaleDateString('vi-VN') : empty);
const curl = (key: string) => `curl -X POST ${window.location.origin}/api/v1/shield/sessions \\
  -H "x-api-key: ${key}" \\
  -H "content-type: application/json" \\
  -d '{}'`;

export default function ApiKeys() {
  const [data, setData] = useState<ApiKeyOverview>();
  const [stats, setStats] = useState<ApiStats>();
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [expires, setExpires] = useState('');
  const [secret, setSecret] = useState(''); // the only copy of a new key: dropped when its dialog closes
  const [removing, setRemoving] = useState<ApiKey>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Keep reference timestamp in state so render stays pure (no Date.now()/new Date() in render body).
  const [now, setNow] = useState(() => Date.now());

  const fail = (e: unknown) => setError(errorMessage(e));
  const refresh = () =>
    Promise.all([apiKeysRequest().then(setData), apiStatsRequest().then(setStats)])
      .then(() => setNow(Date.now()))
      .catch(fail);
  useEffect(() => { void refresh(); }, []);

  const run = async (action: () => Promise<unknown>) => {
    setError('');
    setBusy(true);
    try {
      await action();
      await refresh();
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      const made = await createApiKeyRequest({ name, ...(expires && { expiresAt: new Date(`${expires}T23:59:59`).toISOString() }) });
      setSecret(made.key);
      setCreating(false);
      setName('');
      setExpires('');
    });

  const allowed = Boolean(data?.usage.limit);
  const today = new Date(now).toLocaleDateString('sv-SE');
  const alert = error && <p role="alert" className="rounded-lg bg-red/10 px-3.5 py-2 text-sm text-red">{error}</p>;

  return (
    <>
      <PageHeader
        title="API Keys"
        subtitle="Kết nối hệ thống của bạn với BitHawk. Gửi key trong header x-api-key."
        action={allowed ? <Button size="md" onClick={() => { setError(''); setCreating(true); }}>Tạo key</Button> : undefined}
      />
      <div className="space-y-6">
        <p className="text-sm"><Link to="/docs" className="font-semibold text-blue hover:underline">Xem tài liệu API →</Link></p>
        {!creating && alert}
        {data && !allowed && (
          <Card title="Cần gói Team">
            <p className="text-sm text-sub">Gói hiện tại không gồm quyền gọi API. <Link to="/billing" className="font-semibold text-blue hover:underline">Nâng cấp lên Team</Link> để tạo key.</p>
          </Card>
        )}
        {data && stats && (allowed || stats.total > 0) && <Stats usage={data.usage} stats={stats} />}
        {data && (
          <Card title="Key của bạn">
            {data.keys.length === 0 ? (
              <p className="text-sm text-sub">Chưa có key nào.</p>
            ) : (
              <>
                <p className="mb-2 text-xs text-sub sm:hidden">Vuốt ngang để xem đầy đủ bảng →</p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-sub">
                      <tr>{['Tên', 'Key', 'Trạng thái', 'Dùng lần cuối', 'Ngày tạo', 'Hết hạn', ''].map((h) => <th key={h} className="whitespace-nowrap py-2 pr-4 font-semibold">{h}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-line text-ink">
                      {data.keys.map((k) => {
                        const expired = k.expiresAt !== null && new Date(k.expiresAt).getTime() <= now;
                        return (
                          <tr key={k.id}>
                            <td className="min-w-[120px] py-2.5 pr-4 font-semibold [overflow-wrap:anywhere]">{k.name}</td>
                            <td className="whitespace-nowrap py-2.5 pr-4 font-mono text-[13px]">{k.hint}</td>
                            <td className="whitespace-nowrap py-2.5 pr-4">
                              <StatusPill surface="light" kind={expired ? 'bad' : k.status === 'active' ? 'ok' : 'muted'}>{expired ? 'Hết hạn' : k.status === 'active' ? 'Đang bật' : 'Đã tắt'}</StatusPill>
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-sub">{date(k.lastUsedAt, 'Chưa dùng')}</td>
                            <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-sub">{date(k.createdAt, '')}</td>
                            <td className="whitespace-nowrap py-2.5 pr-4 tabular-nums text-sub">{date(k.expiresAt, 'Không')}</td>
                            <td className="py-2.5">
                              <div className="flex items-center justify-end gap-3">
                                <Switch label={`Bật key ${k.name}`} disabled={busy || expired} checked={k.status === 'active'} onChange={(on) => void run(() => setApiKeyStatusRequest(k.id, on ? 'active' : 'disabled'))} />
                                <button type="button" onClick={() => setRemoving(k)} className="whitespace-nowrap text-sm font-semibold text-red hover:underline">Xoá</button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        )}
      </div>

      {creating && (
        <Modal wide title="Tạo API key" onClose={() => setCreating(false)}>
          <div className="space-y-3">
            {alert}
            <label className="block font-semibold text-ink">Tên<input className={INPUT} value={name} maxLength={100} placeholder="Server production" onChange={(e) => setName(e.target.value)} /></label>
            <label className="block font-semibold text-ink">Ngày hết hạn (không bắt buộc)<input type="date" className={INPUT} value={expires} min={today} onChange={(e) => setExpires(e.target.value)} /></label>
            <div className="flex justify-end gap-2">
              <Button size="md" variant="outline" onClick={() => setCreating(false)}>Huỷ</Button>
              <Button size="md" disabled={busy || !name.trim()} onClick={() => void create()}>Tạo</Button>
            </div>
          </div>
        </Modal>
      )}

      {secret && (
        <Modal wide title="Lưu key ngay" dismissible={false} onClose={() => setSecret('')}>
          <p>Key chỉ hiện một lần. Hãy cất vào nơi an toàn, đừng đưa vào mã nguồn.</p>
          <code className="mt-3 block rounded-lg border border-line bg-cream p-2.5 font-mono text-[13px] text-ink [overflow-wrap:anywhere]">{secret}</code>
          <div className="mt-2"><CopyButton text={secret} /></div>
          <pre className="mt-4 overflow-x-auto rounded-lg bg-ink2 p-3 font-mono text-xs leading-5 text-slate-100">{curl(secret)}</pre>
          <div className="mt-4 flex justify-end"><Button size="md" onClick={() => setSecret('')}>Tôi đã lưu</Button></div>
        </Modal>
      )}

      {removing && (
        <Modal title="Xoá API key?" onClose={() => setRemoving(undefined)}>
          <p>Ứng dụng đang dùng key <strong className="text-ink">{removing.name}</strong> sẽ bị từ chối ngay.</p>
          <div className="mt-4 flex justify-end gap-2">
            <Button size="md" variant="outline" onClick={() => setRemoving(undefined)}>Huỷ</Button>
            <Button size="md" className="bg-red text-white hover:bg-red/90" disabled={busy} onClick={() => { const id = removing.id; setRemoving(undefined); void run(() => removeApiKeyRequest(id)); }}>Xoá key</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
