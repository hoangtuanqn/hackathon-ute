export interface BankTransaction {
  id: string;
  account_number: string;
  amount_in: string;
  transaction_content: string;
}

/** The incoming transfer that pays this invoice: right account, code in the note, at least the full amount. */
export const findPayment = (invoice: { code: string; amountVnd: number }, accountNumber: string, txns: BankTransaction[]) =>
  txns.find(
    (t) =>
      t.account_number === accountNumber &&
      Number(t.amount_in) >= invoice.amountVnd &&
      // banking apps may add spaces or change case in the transfer note
      t.transaction_content.replace(/\s/g, '').toUpperCase().includes(invoice.code),
  );
