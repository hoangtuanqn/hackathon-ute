import { useEffect, useState } from 'react';
import { createInvoiceRequest } from '@/api-requests/billing.requests';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Modal from '@/components/ui/Modal';
import PageHeader from '@/components/ui/PageHeader';
import ProgressBar from '@/components/ui/ProgressBar';
import { downgrade, fetchAccount } from '@/features/account/accountSlice';
import { useAppDispatch, useAppSelector } from '@/hooks/useRedux';
import { vnd } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Invoice, PlanDef } from '@/types/billing';
import { errorMessage } from '@/utils/apiError';
import { localizePlanFeature } from '@/utils/localize';
import InvoiceModal from './InvoiceModal';

const STATUS = { pending: 'Chờ thanh toán', paid: 'Đã thanh toán', expired: 'Hết hạn' } as const;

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
  const [leaving, setLeaving] = useState(false);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // a payment may have landed while this page was closed
  useEffect(() => void dispatch(fetchAccount()), [dispatch]);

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

  const { plan, planExpiresAt, runsThisMonth } = acc;
  const planName = (id: PlanDef['id']) => acc.plans.find((p) => p.id === id)?.name ?? id;

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const buy = (id: PlanDef['id']) => void run(async () => {
    setInvoice(await createInvoiceRequest(id));
    void dispatch(fetchAccount());
  });
  const closeInvoice = () => {
    setInvoice(null);
    void dispatch(fetchAccount());
  };

  const price = (p: PlanDef) => (p.priceVnd ? `${vnd(p.priceVnd)} / 30 ngày` : 'Miễn phí');

  return (
    <>
      <PageHeader title="Thanh toán" subtitle="Chọn gói, chuyển khoản theo mã QR, gói được kích hoạt tự động." />
      {error && !leaving && <p role="alert" className="mb-4 rounded-lg bg-red/10 px-4 py-2 text-sm text-red">{error}</p>}

      <Card title="Gói hiện tại">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-3xl font-semibold text-ink">{plan.name}</p>
            <p className="mt-1 text-sm tabular-nums text-sub">{planExpiresAt ? `Dùng đến ngày ${new Date(planExpiresAt).toLocaleDateString('vi-VN')}` : price(plan)}</p>
          </div>
          {plan.priceVnd > 0 && <Button size="md" variant="outline" disabled={busy} onClick={() => buy(plan.id)}>Gia hạn thêm 30 ngày</Button>}
        </div>
        <p className="mt-4 text-sm tabular-nums text-sub">Đã dùng {runsThisMonth.toLocaleString('vi-VN')}/{plan.runsPerMonth.toLocaleString('vi-VN')} lượt chạy Thử nghiệm trong tháng này</p>
        <div className="mt-2"><ProgressBar value={runsThisMonth} max={plan.runsPerMonth} label="Lượt chạy đã dùng trong tháng" /></div>
      </Card>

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
              <p className="mt-1 text-2xl font-semibold tabular-nums text-ink">
                {p.priceVnd ? (
                  <>
                    <span className="whitespace-nowrap">{vnd(p.priceVnd)}</span>
                    <span className="ml-1 whitespace-nowrap text-sm font-normal text-sub">/ 30 ngày</span>
                  </>
                ) : (
                  'Miễn phí'
                )}
              </p>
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
                  <Button size="block" variant={p.priceVnd > plan.priceVnd ? 'primary' : 'outline'} disabled={busy} onClick={() => { setError(''); if (p.priceVnd) buy(p.id); else setLeaving(true); }}>
                    {p.priceVnd > plan.priceVnd ? `Nâng cấp lên ${p.name}` : `Chuyển sang ${p.name}`}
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

      <h2 className="mt-10 mb-4 text-lg font-semibold text-ink">Hóa đơn</h2>
      <Card className="overflow-x-auto p-0">
        {acc.invoices.length ? (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line bg-cream/70 text-xs font-medium text-sub">
              <tr>
                <th className="px-5 py-3 font-semibold">Mã</th>
                <th className="px-5 py-3 font-semibold">Ngày tạo</th>
                <th className="px-5 py-3 font-semibold">Gói</th>
                <th className="px-5 py-3 text-right font-semibold">Số tiền</th>
                <th className="px-5 py-3 font-semibold">Trạng thái</th>
                <th className="px-5 py-3"><span className="sr-only">Thao tác</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {acc.invoices.map((i) => (
                <tr key={i.id} className="transition-colors hover:bg-cream/60">
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-[13px] text-ink">{i.code}</td>
                  <td className="whitespace-nowrap px-5 py-3 tabular-nums text-sub">{new Date(i.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="px-5 py-3 text-ink">{planName(i.plan)}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-ink">{vnd(i.amountVnd)}</td>
                  <td className={cn('whitespace-nowrap px-5 py-3', i.status === 'paid' ? 'font-semibold text-emerald-700' : 'text-sub')}>{STATUS[i.status]}</td>
                  <td className="whitespace-nowrap px-5 py-3 text-right">
                    <button type="button" onClick={() => setInvoice(i)} className="text-sm font-semibold text-blue hover:underline">{i.status === 'pending' ? 'Thanh toán' : 'Xem'}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="p-6 text-center text-sm text-sub">Chưa có hóa đơn nào.</p>}
      </Card>

      {invoice && <InvoiceModal key={invoice.id} invoice={invoice} planName={planName(invoice.plan)} onClose={closeInvoice} />}

      {leaving && (
        <Modal title="Chuyển sang gói Starter?" dismissible={!busy} onClose={() => { if (!busy) setLeaving(false); }}>
          <p>Gói miễn phí có hiệu lực ngay. Thời gian còn lại của gói {plan.name} không được hoàn tiền.</p>
          {error && <p role="alert" className="mt-3 text-red">{error}</p>}
          <div className="mt-5 flex justify-end gap-3">
            <Button size="md" variant="outline" disabled={busy} onClick={() => setLeaving(false)}>Hủy</Button>
            <Button size="md" disabled={busy} onClick={() => void run(async () => { await dispatch(downgrade()).unwrap(); setLeaving(false); })}>Xác nhận</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
