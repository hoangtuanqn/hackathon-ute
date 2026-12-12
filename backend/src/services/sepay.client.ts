import { env } from '../configs/env.js';
import type { BankTransaction } from './payment/match.js';

export const sepayReady = () => Boolean(env.SEPAY_API_KEY && env.SEPAY_ACCOUNT_NUMBER);

/** The latest transactions of the receiving account. Docs: https://docs.sepay.vn/api-giao-dich.html */
export async function listTransactions(): Promise<BankTransaction[]> {
  const url = new URL('https://my.sepay.vn/userapi/transactions/list');
  url.search = new URLSearchParams({ account_number: env.SEPAY_ACCOUNT_NUMBER, limit: '100' }).toString();
  const res = await fetch(url, { headers: { Authorization: `Bearer ${env.SEPAY_API_KEY}` }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`SePay answered ${res.status}`);
  const body = (await res.json()) as { transactions?: BankTransaction[] };
  return body.transactions ?? [];
}

/** A VietQR image that pre-fills account, amount and transfer note in any Vietnamese banking app. */
export const qrUrl = (amountVnd: number, note: string) =>
  `https://qr.sepay.vn/img?${new URLSearchParams({ acc: env.SEPAY_ACCOUNT_NUMBER, bank: env.SEPAY_BANK, amount: String(amountVnd), des: note })}`;
