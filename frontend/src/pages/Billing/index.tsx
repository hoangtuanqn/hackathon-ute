import { useState } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import PageHeader from '@/components/ui/PageHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import { changePlan, fetchAccount, topup } from '@/features/account/accountSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { usd } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { PlanDef } from '@/types/billing';
import { errorMessage } from '@/utils/apiError';
import { localizePlanFeature, localizeTransactionDescription } from '@/utils/localize';

function CheckIcon() {
  return (
    <svg className="mt-0.5 h-4 w-4 shrink-0 text-blue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m5 12 5 5L20 7" />
    </svg>
  );
}

export default function Billing() {
  const dispatch = useAppDispatch();
  const { data: acc, status, error: loadError } = useAppSelector((s) => s.account);
  const [target, setTarget] = useState<PlanDef | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  if (status === 'error' && !acc) {
    return (
      <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red/30 bg-red/5 p-5 text-sm text-red">
        <span>{loadError ?? 'Không tải được thông tin thanh toán.'}</span>
        <Button size="md" variant="outline" onClick={() => void dispatch(fetchAccount())}>Thử lại</Button>
      </div>
    );
  }

  if (!acc) {
    return (
      <div className="space-y-8" aria-busy="true">
        <div className="h-14 w-64 animate-pulse rounded-xl bg-ink/5" />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="h-44 animate-pulse rounded-xl border border-line bg-paper" />
          <div className="h-44 animate-pulse rounded-xl border border-line bg-paper" />
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-64 animate-pulse rounded-xl border border-line bg-paper" />
          ))}
        </div>
      </div>
    );
  }

  const { plan, balanceCents, runsThisMonth } = acc;

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      setNotice(done);
      setTarget(null);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const price = (p: PlanDef) => (p.priceCents ? `${usd(p.priceCents)} / tháng` : 'Miễn phí');
  const charge = target && target.priceCents > plan.priceCents ? target.priceCents : 0;

  return (
    <>
      <PageHeader title="Thanh toán" subtitle="Quản lý gói và ví của bạn. Chế độ demo: không có tiền thật và không cần thẻ." />
      <div aria-live="polite">
        {notice && <p role="status" className="mb-4 rounded-lg bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{notice}</p>}
        {error && !target && <p role="alert" className="mb-4 rounded-lg bg-red/10 px-4 py-2 text-sm text-red">{error}</p>}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Ví">
          <p className="text-3xl font-semibold tabular-nums text-ink">{usd(balanceCents)}</p>
          <p className="mt-1 text-sm text-sub">Dùng để trả phí nâng cấp gói.</p>
          <p className="mt-4 text-sm font-semibold text-ink">Nạp tiền (giả lập)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {acc.topupAmountsCents.map((a) => (
              <Button key={a} size="md" variant="outline" disabled={busy} onClick={() => void run(() => dispatch(topup(a)).unwrap(), `Đã nạp ${usd(a)} vào ví.`)}>+ {usd(a)}</Button>
            ))}
          </div>
        </Card>

        <Card title="Gói hiện tại">
          <p className="text-3xl font-semibold text-ink">{plan.name}</p>
          <p className="mt-1 text-sm tabular-nums text-sub">{price(plan)}</p>
          <p className="mt-4 text-sm tabular-nums text-sub">Đã dùng {runsThisMonth.toLocaleString('vi-VN')}/{plan.runsPerMonth.toLocaleString('vi-VN')} lượt chạy Thử nghiệm trong tháng này</p>
          <div className="mt-2"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Lượt chạy đã dùng trong tháng" /></div>
        </Card>
      </div>

      <h2 className="mt-10 mb-4 text-lg font-semibold text-ink">Các gói</h2>
      <div className="grid gap-6 md:grid-cols-3">
        {acc.plans.map((p) => {
          const current = p.id === plan.id;
          return (
            <Card key={p.id} className={cn('flex flex-col', current && 'border-blue ring-1 ring-blue')}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-ink">{p.name}</h3>
                {current && <span className="whitespace-nowrap rounded-full bg-blue/10 px-2.5 py-0.5 text-xs font-semibold text-blue">Hiện tại</span>}
              </div>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">{price(p)}</p>
              <ul className="mt-4 space-y-2.5 text-sm text-sub">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2">
                    <CheckIcon />
                    <span>{localizePlanFeature(f)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-6">
                {current ? (
                  <Button size="block" variant="outline" disabled>Gói của bạn</Button>
                ) : (
                  <Button size="block" onClick={() => { setError(''); setTarget(p); }}>
                    {p.priceCents > plan.priceCents ? `Nâng cấp lên ${p.name}` : `Chuyển sang ${p.name}`}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
        <Card className="flex flex-col">
          <h3 className="text-lg font-semibold text-ink">Enterprise</h3>
          <p className="mt-1 text-2xl font-semibold text-ink">Tùy chỉnh</p>
          <ul className="mt-4 space-y-2.5 text-sm text-sub">
            <li className="flex items-start gap-2"><CheckIcon /><span>Tự lưu trữ / VPC</span></li>
            <li className="flex items-start gap-2"><CheckIcon /><span>SSO, RBAC, SLA</span></li>
            <li className="flex items-start gap-2"><CheckIcon /><span>Chính sách tùy chỉnh</span></li>
          </ul>
          <div className="mt-auto pt-6"><Button size="block" variant="outline" href="mailto:sales@bithawk.test">Liên hệ chúng tôi</Button></div>
        </Card>
      </div>

      <h2 className="mt-10 mb-4 text-lg font-semibold text-ink">Giao dịch</h2>
      <Card className="overflow-x-auto p-0">
        {acc.transactions.length ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream/70 text-xs font-medium text-sub">
              <tr>
                <th className="px-5 py-3 font-semibold">Ngày</th>
                <th className="px-5 py-3 font-semibold">Mô tả</th>
                <th className="px-5 py-3 text-right font-semibold">Số tiền</th>
                <th className="px-5 py-3 text-right font-semibold">Số dư</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {acc.transactions.map((t) => (
                <tr key={t.id} className="transition-colors hover:bg-cream/60">
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-[13px] tabular-nums text-sub">{new Date(t.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="px-5 py-3 text-ink">{localizeTransactionDescription(t.description)}</td>
                  <td className={cn('whitespace-nowrap px-5 py-3 text-right font-mono text-[13px] font-semibold tabular-nums', t.amountCents < 0 ? 'text-ink' : 'text-emerald-700')}>
                    {t.amountCents > 0 ? '+' : ''}{usd(t.amountCents)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-[13px] tabular-nums text-sub">{usd(t.balanceAfterCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="p-6 text-center text-sm text-sub">Chưa có giao dịch nào.</p>}
      </Card>

      {target && (
        <Modal
          title={`${target.priceCents > plan.priceCents ? 'Nâng cấp' : 'Chuyển'} sang ${target.name}?`}
          dismissible={!busy}
          onClose={() => { if (!busy) setTarget(null); }}
        >
          <dl className="space-y-1.5 tabular-nums">
            <div className="flex justify-between"><dt>Thanh toán hôm nay</dt><dd className="font-semibold text-ink">{usd(charge)}</dd></div>
            <div className="flex justify-between"><dt>Số dư ví</dt><dd>{usd(balanceCents)}</dd></div>
            <div className="flex justify-between"><dt>Số dư sau đó</dt><dd>{usd(balanceCents - charge)}</dd></div>
          </dl>
          {target.priceCents < plan.priceCents && <p className="mt-3">Hạ gói miễn phí và có hiệu lực ngay. Thời gian chưa dùng không được hoàn tiền.</p>}
          {charge > balanceCents && <p role="alert" className="mt-3 text-red">Số dư không đủ. Hãy nạp thêm tiền trước.</p>}
          {error && <p role="alert" className="mt-3 text-red">{error}</p>}
          <div className="mt-5 flex justify-end gap-3">
            <Button size="md" variant="outline" disabled={busy} onClick={() => setTarget(null)}>Hủy</Button>
            <Button size="md" disabled={busy || charge > balanceCents} onClick={() => void run(() => dispatch(changePlan(target.id)).unwrap(), `Bạn đang dùng gói ${target.name}.`)}>
              {busy ? 'Đang cập nhật…' : 'Xác nhận'}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
