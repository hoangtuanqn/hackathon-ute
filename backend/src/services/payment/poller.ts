import { env } from '../../configs/env.js';
import { billingRepository as repo } from '../../repositories/billing.repositories.js';
import { listTransactions, sepayReady } from '../sepay.client.js';
import { findPayment } from './match.js';

const EVERY_MS = 5000;
// money can arrive after the invoice expired on screen; it is still credited for a day
const LATE_MS = 24 * 60 * 60 * 1000;

async function settle() {
  const waiting = await repo.pendingInvoices(new Date(Date.now() - LATE_MS));
  if (!waiting.length) return; // nothing to pay: do not call SePay
  const txns = await listTransactions();
  for (const invoice of waiting) {
    const paid = findPayment(invoice, env.SEPAY_ACCOUNT_NUMBER, txns);
    if (paid) await repo.markPaid(invoice.id, paid.id);
  }
}

/** Asks SePay every 5 seconds while there are unpaid invoices. */
export function startPaymentPolling() {
  if (!sepayReady()) return console.warn('SePay is not configured: payments are off');
  let busy = false;
  setInterval(() => {
    if (busy) return;
    busy = true;
    settle()
      .catch((e: unknown) => console.error('payment check failed:', e instanceof Error ? e.message : e))
      .finally(() => { busy = false; });
  }, EVERY_MS);
}
