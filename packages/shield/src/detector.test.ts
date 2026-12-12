import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shield, type ShieldOptions } from './index.js';

const ctx = { sessionId: 's1' };
const strip = (s: string) => s.replace(/#[0-9a-f]{8}/g, '');
const fake = (...m: [string, string][]): ShieldOptions['detector'] => async () => m.map(([type, text]) => ({ type, text })) as never;

test('detector adds names and order codes, every occurrence, and they are restored', async () => {
  const shield = new Shield({ detector: fake(['NAME', 'Lan'], ['ORDER_ID', 'DH-001']) });
  const { text } = await shield.protectInput('Đơn DH-001 của Lan, sđt 0912 345 678. Gọi Lan.', ctx);
  assert.equal(strip(text), 'Đơn <ORDER_ID_1> của <NAME_1>, sđt <PHONE_1>. Gọi <NAME_1>.');
  assert.equal((await shield.protectOutput(text, ctx)).text, 'Đơn DH-001 của Lan, sđt 0912 345 678. Gọi Lan.');
});

test('a detector span overlapping a regex finding never unmasks part of it', async () => {
  const shield = new Shield({ detector: fake(['ADDRESS', 'gọi 0912']) });
  const { text } = await shield.protectInput('gọi 0912 345 678 nhé', ctx);
  assert.ok(!/0912|345|678/.test(strip(text)), text);
});

test('detector failure or junk keeps regex masking and reports the error', async () => {
  let errors = 0;
  const down = new Shield({ detector: async () => { throw new Error('offline'); }, onDetectorError: () => errors++ });
  assert.equal(strip((await down.protectInput('sđt 0912345678', ctx)).text), 'sđt <PHONE_1>');
  assert.equal(errors, 1);
  const junk = new Shield({ detector: fake(['NAME', ''], ['NAME', 'không có trong văn bản'], ['BOGUS' as never, 'abc']) });
  assert.equal((await junk.protectInput('abc xyz', ctx)).text, 'abc xyz');
});

test('outside content also goes through the detector', async () => {
  const shield = new Shield({ detector: fake(['NAME', 'Trần Thị A']) });
  assert.equal(strip((await shield.protectExternal('docs', 'Khách: Trần Thị A', ctx)).text), 'Khách: <NAME_1>');
});

test('where both detectors overlap, the pattern type wins', async () => {
  const shield = new Shield({ detector: fake(['BANK_ACCOUNT', 'CCCD: 012345678901']) });
  assert.equal(strip((await shield.protectInput('A | CCCD: 012345678901', ctx)).text), 'A | <CCCD_1>');
});
