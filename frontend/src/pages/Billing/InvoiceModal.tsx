import { useEffect, useState } from 'react';
import { invoiceRequest } from '@/api-requests/billing.requests';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import Modal from '@/components/ui/Modal';
import { fetchAccount } from '@/features/account/accountSlice';
import { useAppDispatch } from '@/hooks/useRedux';
import { vnd } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { Invoice } from '@/types/billing';

function Line({ label, value, copy }: { label: string; value: string; copy?: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(t);
  }, [copied]);

  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt>{label}</dt>
      <dd className="flex items-center gap-1.5 text-right font-semibold tabular-nums text-ink">
        <span>{value}</span>
        {copy && (
          <button
            type="button"
            onClick={() => void navigator.clipboard.writeText(copy).then(() => setCopied(true)).catch(() => {})}
            className={cn(
              'inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue/30',
              copied
                ? 'border-emerald-200 bg-emerald-50 text-emerald-600'
                : 'border-transparent text-sub hover:border-line hover:bg-cream hover:text-blue',
            )}
            aria-label={copied ? `Đã sao chép ${label.toLowerCase()}` : `Sao chép ${label.toLowerCase()}`}
            title={copied ? 'Đã sao chép' : 'Sao chép'}
          >
            <Icon name={copied ? 'check' : 'copy'} className="h-4 w-4" />
          </button>
        )}
      </dd>
    </div>
  );
}

/** The bill with its VietQR. Asks our backend every 5 seconds whether SePay has seen the money. */
export default function InvoiceModal({ invoice: initial, planName, onClose }: { invoice: Invoice; planName: string; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const [invoice, setInvoice] = useState(initial);
  const [now, setNow] = useState(Date.now);
  const paid = invoice.status === 'paid';
  const left = Math.max(0, Math.floor((new Date(invoice.expiresAt).getTime() - now) / 1000));
  const expired = invoice.status === 'expired' || (!paid && left === 0);

  useEffect(() => {
    if (paid) return void dispatch(fetchAccount());
    if (expired) return;
    const clock = window.setInterval(() => setNow(Date.now()), 1000);
    // a failed check is simply retried on the next tick
    const check = window.setInterval(() => void invoiceRequest(initial.id).then(setInvoice).catch(() => {}), 5000);
    return () => { window.clearInterval(clock); window.clearInterval(check); };
  }, [paid, expired, initial.id, dispatch]);

  return (
    <Modal title={`Hóa đơn ${invoice.code}`} onClose={onClose}>
      {paid ? (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900">
          <strong>Thanh toán thành công.</strong> Gói {planName} đã được kích hoạt.
        </p>
      ) : !expired ? (
        <img src={invoice.qrUrl} alt={`Mã QR chuyển khoản ${vnd(invoice.amountVnd)}, nội dung ${invoice.code}`} width="224" height="224" className="mx-auto h-56 w-56 border border-line object-contain" />
      ) : (
        <p role="alert" className="text-red">Hóa đơn đã hết hạn. Nếu bạn đã chuyển khoản, gói vẫn được kích hoạt khi tiền tới trong vòng 24 giờ.</p>
      )}

      <dl className="mt-3 divide-y divide-line">
        <Line label="Gói" value={`${planName} · 30 ngày`} />
        <Line label="Số tiền" value={vnd(invoice.amountVnd)} copy={paid ? undefined : String(invoice.amountVnd)} />
        {!paid && (
          <>
            <Line label="Ngân hàng" value={invoice.bank} />
            <Line label="Số tài khoản" value={invoice.accountNumber} copy={invoice.accountNumber} />
            <Line label="Nội dung" value={invoice.code} copy={invoice.code} />
          </>
        )}
        {invoice.paidAt && <Line label="Thanh toán lúc" value={new Date(invoice.paidAt).toLocaleString('vi-VN')} />}
      </dl>

      {!paid && left > 0 && (
        <p role="status" className="mt-3 text-[13px]">
          Giữ đúng nội dung chuyển khoản. Đang chờ tiền, còn <span className="tabular-nums">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>.
        </p>
      )}
      <div className="mt-4 flex justify-end">
        <Button size="md" variant={paid ? 'primary' : 'outline'} onClick={onClose}>{paid ? 'Xong' : 'Đóng'}</Button>
      </div>
    </Modal>
  );
}
