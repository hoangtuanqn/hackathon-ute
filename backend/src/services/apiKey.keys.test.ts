import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateKey, hashApiKey, keyUsable } from './apiKey.keys.js';

test('a generated key is prefixed, hashed and hinted', () => {
  const k = generateKey();
  assert.match(k.key, /^sk-bh-[A-Za-z0-9_-]{43}$/);
  assert.equal(k.keyHash, hashApiKey(k.key));
  assert.equal(k.hint, `sk-bh-${k.key.slice(6, 9)}…${k.key.slice(-4)}`);
  assert.notEqual(generateKey().key, k.key);
});

test('disabled and expired keys are not usable', () => {
  const now = new Date('2026-12-12T00:00:00Z');
  assert.equal(keyUsable({ status: 'active', expiresAt: null }, now), true);
  assert.equal(keyUsable({ status: 'disabled', expiresAt: null }, now), false);
  assert.equal(keyUsable({ status: 'active', expiresAt: now }, now), false);
});
