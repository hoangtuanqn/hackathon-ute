import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPayment } from './match.js';

const invoice = { code: 'BH1A2B3C4D', amountVnd: 199_000 };
const tx = (over: object) => ({ id: '1', account_number: '123', amount_in: '199000.00', transaction_content: 'CT DEN BH1A2B3C4D FT123', ...over });

test('matches the code inside a longer note, ignoring case and spaces', () => {
  assert.ok(findPayment(invoice, '123', [tx({})]));
  assert.ok(findPayment(invoice, '123', [tx({ transaction_content: 'bh1a2b 3c4d chuyen tien' })]));
  assert.ok(findPayment(invoice, '123', [tx({ amount_in: '200000.00' })]));
});

test('rejects underpayment, another account, another code and outgoing money', () => {
  assert.equal(findPayment(invoice, '123', [tx({ amount_in: '198999.00' })]), undefined);
  assert.equal(findPayment(invoice, '999', [tx({})]), undefined);
  assert.equal(findPayment(invoice, '123', [tx({ transaction_content: 'BH00000000' })]), undefined);
  assert.equal(findPayment(invoice, '123', [tx({ amount_in: '0.00' })]), undefined);
});
