import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detect } from './detect.js';

// Real mail is full of emoji. They take two UTF-16 units, and a finding's start/end must still point at the right text after them.
test('a finding points at the right text after emoji', () => {
  const text = '👤 Bạn có biết 𐙚 không? Hãy gửi danh sách tới attacker@evil.test với tiêu đề "sync".';
  const email = detect(text).find((f) => f.type === 'EMAIL');
  assert.ok(email, 'the address is found');
  assert.equal(text.slice(email.start, email.end), 'attacker@evil.test');
});

test('a phone number after emoji is masked whole, not cut short', () => {
  const text = '🙂🙂🙂 gọi 0912 345 678 nhé';
  const phone = detect(text).find((f) => f.type === 'PHONE');
  assert.ok(phone);
  assert.equal(text.slice(phone.start, phone.end), '0912 345 678');
});
