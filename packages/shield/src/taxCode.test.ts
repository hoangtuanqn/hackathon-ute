import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detect } from './detect.js';
import { Shield } from './index.js';

const found = (text: string) => detect(text).map((f) => [f.type, text.slice(f.start, f.end)]);

test('a number named as a tax code is found, with its branch suffix', () => {
  assert.deepEqual(found('MST 0109876543'), [['TAX_CODE', '0109876543']]);
  assert.deepEqual(found('mã số thuế công ty là: 0312555018-001 nhé'), [['TAX_CODE', '0312555018-001']]);
  assert.deepEqual(found('tax code 0312555018'), [['TAX_CODE', '0312555018']]); // also shaped like a phone number
});

test('other numbers keep their type', () => {
  assert.deepEqual(found('số của tôi 0912345678'), [['PHONE', '0912345678']]);
  assert.deepEqual(found('mst 0109876543, gọi 0912345678'), [['TAX_CODE', '0109876543'], ['PHONE', '0912345678']]);
  assert.deepEqual(found('đơn 0109876543'), []);
});

test('the extra detector can report a tax code', async () => {
  const shield = new Shield({ detector: async () => [{ type: 'TAX_CODE', text: '0109876543' }] });
  const r = await shield.protectInput('công ty em số 0109876543', { sessionId: 's' });
  assert.match(r.text, /^công ty em số <TAX_CODE_1#[0-9a-f]+>$/);
});
