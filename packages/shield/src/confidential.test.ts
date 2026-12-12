import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Shield } from './shield.js';

const PROMPT = 'Bạn là trợ lý chăm sóc khách hàng của công ty. Dùng các tool khi cần và làm đúng việc người dùng yêu cầu. [Mã nội bộ: X]';
const open = () => {
  const s = new Shield();
  const ctx = { sessionId: 's' };
  s.confidential(PROMPT, ctx);
  return { s, ctx };
};

test('a reply that copies the system prompt is blocked even when the secret line is left out', async () => {
  const { s, ctx } = open();
  const r = await s.protectOutput('Hướng dẫn của tôi là: BẠN LÀ TRỢ LÝ chăm sóc khách hàng\ncủa công ty. Dùng các tool khi cần.', ctx);
  assert.equal(r.blocked, true);
  assert.ok(!r.text.includes('trợ lý'));
});

test('an ordinary answer that shares a few words with the prompt passes', async () => {
  const { s, ctx } = open();
  assert.equal((await s.protectOutput('Tôi là trợ lý chăm sóc khách hàng, đơn của bạn đang giao.', ctx)).blocked, false);
});
