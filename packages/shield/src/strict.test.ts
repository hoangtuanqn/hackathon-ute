import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detect } from './detect.js';
import { generalize } from './generalize.js';
import { Shield, type ShieldOptions } from './index.js';

const ctx = { sessionId: 's' };
const strip = (s: string) => s.replace(/#[0-9a-f]{8}/g, '');
const found = (text: string) => detect(text).map((f) => [f.type, text.slice(f.start, f.end)]);
const fake = (...m: [string, string][]): ShieldOptions['detector'] => async () => m.map(([type, text]) => ({ type, text })) as never;

test('health insurance numbers: the 15 character card, and 10 digits only when named', () => {
  assert.deepEqual(found('thẻ DN4797931234567'), [['BHYT', 'DN4797931234567']]);
  assert.deepEqual(found('mã HS 4 79 79 312345 67 nhé'), [['BHYT', 'HS 4 79 79 312345 67']]);
  assert.deepEqual(found('số BHYT: 0123456789'), [['BHYT', '0123456789']]);
  assert.deepEqual(found('mã BHXH 0912345678'), [['BHYT', '0912345678']]); // also shaped like a phone number
  assert.deepEqual(found('số 0123456789'), []);
});

test('a connection string with a password is a secret, one without is left alone', () => {
  assert.deepEqual(found('db: mysql://root:S3cret!@10.0.0.5:3306/app ok'), [['SECRET', 'mysql://root:S3cret!@10.0.0.5:3306/app']]);
  assert.deepEqual(found('mongodb+srv://app:p%40ss@cluster0.example.net/db'), [['SECRET', 'mongodb+srv://app:p%40ss@cluster0.example.net/db']]);
  assert.deepEqual(found('redis://localhost:6379 và https://example.com/a'), []);
});

test('money is rounded down to two figures and a birth date becomes an age', () => {
  const g = (s: string) => generalize(s, new Date('2026-12-13'));
  assert.equal(g('lương 28.500.000đ'), 'lương ~28 triệu');
  assert.equal(g('dư nợ 48.350.000 VND, trả 6,100,000 đồng'), 'dư nợ ~48 triệu, trả ~6,1 triệu');
  assert.equal(g('thu nhập 14000000 VNĐ; vay 1.250.000.000đ'), 'thu nhập ~14 triệu; vay ~1,2 tỷ');
  assert.equal(g('số dư 27.052.733'), 'số dư ~27 triệu');
  assert.equal(g('sinh ngày 12/03/1990, ở đây'), '36 tuổi, ở đây');
  assert.equal(g('Ngày sinh: 20/12/1990'), '35 tuổi'); // birthday not reached yet
  assert.equal(g('em sinh năm 2000'), 'em 26 tuổi');
});

test('what is not a salary or a birth date is left alone', () => {
  const same = ['phí 350.000đ', 'STK 0071000123456', 'bản 1.000.000 người dùng', 'LDL-C 4.2 mmol/L', 'khám ngày 12/03/2026', 'sinh ngày 31/02/1990'];
  for (const s of same) assert.equal(generalize(s, new Date('2026-12-13')), s);
});

test('generalizing is off by default and never moves the finding offsets', async () => {
  const text = 'lương 28.500.000đ, sđt 0912345678';
  assert.match((await new Shield().protectInput(text, ctx)).text, /28\.500\.000đ/);
  const r = await new Shield({ generalize: true }).protectInput(text, ctx);
  assert.equal(strip(r.text), 'lương ~28 triệu, sđt <PHONE_1>');
  assert.equal(text.slice(r.findings[0]!.start, r.findings[0]!.end), '0912345678');
});

test('with onDetectorFailure "block" nothing is returned when the detector is down', async () => {
  const shield = new Shield({ detector: async () => { throw new Error('offline'); }, onDetectorFailure: 'block' });
  await assert.rejects(shield.protectInput('chị Lan', ctx), /offline/);
  await assert.rejects(shield.protectExternal('email', 'chị Lan', ctx), /offline/);
  await assert.rejects(shield.protectOutput('chị Lan', ctx), /offline/);
  // a value from a refused message was never accepted, so it must not count as typed by the user
  assert.equal(shield.evaluate('send_email', { to: 'a@evil.test' }, ctx).params[0]!.origin, 'unknown');
  await assert.rejects(shield.protectInput('gửi a@evil.test', ctx));
  assert.equal(shield.evaluate('send_email', { to: 'a@evil.test' }, ctx).params[0]!.origin, 'unknown');
});

test('the output is also checked by the detector, and tokens stay intact', async () => {
  const shield = new Shield({ detector: fake(['NAME', 'Lan'], ['NAME', 'Trần Văn B'], ['NAME', 'NAME']) });
  const { text } = await shield.protectInput('gọi Lan', ctx);
  const out = await shield.protectOutput(`Đã gọi ${text.slice(4)} và Trần Văn B`, ctx);
  assert.equal(out.text, 'Đã gọi Lan và [NAME]');
});
