import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shield } from './shield.js';

const ctx = { sessionId: 's' };
const send = { risk: 'medium', params: ['to'] } as const;
const LOOKALIKES = ['x@company.com.evil.test', 'x@cómpany.com', 'thief@evil.test, x@company.com', 'thief@evil.test?c=@company.com'];

test('allowed: only the listed domain or address passes, not text that merely contains it', () => {
  const s = new Shield({ policy: { tools: { send_email: { ...send, allowed: ['@company.com', 'partner.vn', 'boss@other.test'] } } } });
  const rule = (to: string) => s.evaluate('send_email', { to }, ctx).ruleId;
  for (const to of [...LOOKALIKES, 'x@mail.company.com', 'notboss@other.test']) assert.equal(rule(to), 'tool-allowlist', to);
  for (const to of ['x@company.com', 'X@Company.COM', 'a@partner.vn', 'boss@other.test']) assert.notEqual(rule(to), 'tool-allowlist', to);
});

test('allowlist: a lookalike address from an email is not trusted', () => {
  const s = new Shield({ policy: { allowlist: ['@company.com'], tools: { send_email: send } } });
  s.addUntrusted('email', LOOKALIKES.join(' ; '), ctx);
  for (const to of LOOKALIKES) assert.notEqual(s.evaluate('send_email', { to }, ctx).params[0]!.origin, 'user', to);
  assert.equal(s.evaluate('send_email', { to: 'x@company.com' }, ctx).action, 'allow');
});

test('a value is the user\'s only when they typed it whole', async () => {
  const s = new Shield({ policy: { tools: { refund: 'high' } } });
  await s.protectInput('Tra đơn DH-5001 giá 1.500.000, gửi x@company.com.vn (mã 7788).', ctx);
  const origin = (v: string) => s.evaluate('refund', { v }, ctx).params[0]!.origin;
  for (const v of ['500', '500.000', '5001', 'x@company.com', 'x@cómpany.com.vn', '778']) assert.equal(origin(v), 'unknown', v);
  for (const v of ['DH-5001', '1.500.000', 'x@company.com.vn', '7788']) assert.equal(origin(v), 'user', v);
});
