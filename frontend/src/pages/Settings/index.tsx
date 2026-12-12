import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { linkCodeRequest, notificationsRequest, testRequest, unlinkRequest, updatePrefsRequest } from '@/api-requests/notifications.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import PageHeader from '@/components/ui/PageHeader';
import Switch from '@/components/ui/Switch';
import { useAppSelector } from '@/hooks/useRedux';
import type { NotificationStatus } from '@/types/notifications';
import { errorMessage } from '@/utils/apiError';

const POLL_MS = 3000;

function TelegramCard() {
  const [s, setS] = useState<NotificationStatus | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [link, setLink] = useState<{ code: string; deepLink: string; until: number } | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    notificationsRequest()
      .then((n) => { if (live) { setS(n); setLoadErr(''); } })
      .catch((e: unknown) => { if (live) setLoadErr(errorMessage(e)); });
    return () => { live = false; };
  }, [reloadKey]);

  // while a link code is open, check every few seconds whether the user pressed Start in Telegram
  useEffect(() => {
    if (!link) return;
    let live = true;
    const t = setInterval(() => {
      if (Date.now() > link.until) return setLink(null);
      void notificationsRequest()
        .then((n) => {
          if (!live || !n.telegram.linked) return;
          setS(n);
          setLink(null);
          setMsg({ kind: 'ok', text: 'Đã kết nối Telegram.' });
        })
        .catch(() => undefined);
    }, POLL_MS);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [link]);

  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setMsg(null);
    try { await fn(); if (ok) setMsg({ kind: 'ok', text: ok }); } catch (e) { setMsg({ kind: 'err', text: errorMessage(e) }); } finally { setBusy(false); }
  };

  if (loadErr && !s) {
    return (
      <Card title="Phê duyệt qua Telegram">
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 text-sm text-red">
          <span>{loadErr}</span>
          <Button size="md" variant="outline" onClick={() => { setLoadErr(''); setReloadKey((k) => k + 1); }}>Thử lại</Button>
        </div>
      </Card>
    );
  }

  if (!s) {
    return (
      <Card title="Phê duyệt qua Telegram">
        <div className="space-y-2.5" aria-busy="true">
          <div className="h-4 w-3/4 animate-pulse rounded bg-ink/5" />
          <div className="h-10 w-40 animate-pulse rounded-full bg-ink/5" />
        </div>
      </Card>
    );
  }

  return (
    <Card
      title="Phê duyệt qua Telegram"
      action={
        s.telegram.linked ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" aria-hidden="true" />
            Đã kết nối
          </span>
        ) : undefined
      }
    >
      <p className="text-sm text-sub">Nhận tin nhắn có nút Duyệt và Từ chối khi agent cần bạn quyết định, và tùy chọn khi một hành động bị chặn.</p>

      <div className="mt-4 text-sm" aria-live="polite">
        {!s.botConfigured ? (
          <p className="rounded-lg bg-ink/5 px-4 py-3 text-sub">Máy chủ này chưa cấu hình bot Telegram. Quản trị viên cần thiết lập token và username của bot.</p>
        ) : !s.planAllowsTelegram ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-ink/5 px-4 py-3">
            <span className="text-sub">Thông báo Telegram nằm trong gói Team.</span>
            <Link to="/billing" className="rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-cream transition-colors hover:bg-blue">Nâng cấp</Link>
          </div>
        ) : s.telegram.linked ? (
          <div className="space-y-4">
            <p className="text-ink">Đã kết nối{s.telegram.name ? ` với ${s.telegram.name}` : ''}.</p>
            <div className="flex items-center justify-between gap-4"><span className="text-ink">Yêu cầu phê duyệt</span><Switch label="Thông báo khi có yêu cầu phê duyệt" checked={s.notifyApprovals} disabled={busy} onChange={(v) => void act(async () => setS(await updatePrefsRequest({ notifyApprovals: v })))} /></div>
            <div className="flex items-center justify-between gap-4"><span className="text-ink">Hành động bị chặn</span><Switch label="Thông báo khi hành động bị chặn" checked={s.notifyBlocks} disabled={busy} onChange={(v) => void act(async () => setS(await updatePrefsRequest({ notifyBlocks: v })))} /></div>
            <div className="flex flex-wrap gap-3 pt-1">
              <Button size="md" variant="outline" disabled={busy} onClick={() => void act(() => testRequest(), 'Đã gửi tin nhắn thử.')}>Gửi tin nhắn thử</Button>
              <Button size="md" variant="outline" disabled={busy} onClick={() => void act(async () => setS(await unlinkRequest()), 'Đã ngắt kết nối Telegram.')}>Ngắt kết nối</Button>
            </div>
          </div>
        ) : link ? (
          <div className="space-y-3 rounded-lg border border-line bg-cream/60 p-4">
            <p className="text-ink">Mở Telegram và nhấn <strong>Start</strong>.</p>
            <a href={link.deepLink} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-semibold text-cream transition-colors hover:bg-blue">Mở Telegram</a>
            <p className="text-xs text-sub">Hoặc gửi <code className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-ink">/start {link.code}</code> cho bot. Mã chỉ dùng được một lần và hết hạn sau 10 phút. Đang chờ bạn…</p>
            <Button size="md" variant="outline" onClick={() => setLink(null)}>Hủy</Button>
          </div>
        ) : (
          <Button size="md" disabled={busy} onClick={() => void act(async () => { const l = await linkCodeRequest(); setLink({ code: l.code, deepLink: l.deepLink, until: Date.now() + l.expiresInMinutes * 60_000 }); })}>Kết nối Telegram</Button>
        )}
      </div>
      {msg && <p role={msg.kind === 'err' ? 'alert' : 'status'} className={`mt-3 text-sm ${msg.kind === 'err' ? 'text-red' : 'text-emerald-700'}`}>{msg.text}</p>}
    </Card>
  );
}

export default function Settings() {
  const user = useAppSelector((s) => s.auth.user);
  return (
    <>
      <PageHeader title="Cài đặt" subtitle="Tài khoản của bạn và cách BitHawk liên hệ với bạn." />
      <div className="max-w-2xl space-y-6">
        <Card title="Hồ sơ">
          <dl className="space-y-3 text-sm">
            <div className="grid gap-0.5 sm:grid-cols-[120px_1fr] sm:gap-3">
              <dt className="text-sub">Tên</dt>
              <dd className="break-words text-ink">{user?.name}</dd>
            </div>
            <div className="grid gap-0.5 sm:grid-cols-[120px_1fr] sm:gap-3">
              <dt className="text-sub">Email</dt>
              <dd className="break-words text-ink">{user?.email}</dd>
            </div>
            <div className="grid gap-0.5 sm:grid-cols-[120px_1fr] sm:gap-3">
              <dt className="text-sub">Đăng nhập</dt>
              <dd className="text-ink">Tài khoản Google</dd>
            </div>
          </dl>
        </Card>
        <TelegramCard />
      </div>
    </>
  );
}
