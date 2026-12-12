import assert from 'node:assert/strict';
import { test } from 'node:test';
import { settle, waitApproval } from './approvals.js';

test('an approval can be decided once, and only by its own run', async () => {
  const p = waitApproval('ev-1', 'run-1');
  assert.equal(settle('ev-1', true, 'run-other'), false); // another run cannot decide it
  assert.equal(settle('ev-1', true, 'run-1'), true);
  assert.equal(await p, true);
  assert.equal(settle('ev-1', false, 'run-1'), false); // replay is ignored
  assert.equal(settle('ev-unknown', true), false);
});

test('a hash-bound approval requires exact argsHash to approve and still allows reject without hash', async () => {
  const hash = '0123456789abcdef';
  const p1 = waitApproval('ev-hash-1', 'run-2', hash);
  assert.equal(settle('ev-hash-1', true, { runId: 'run-2' }), false); // missing argsHash cannot approve
  assert.equal(settle('ev-hash-1', true, { runId: 'run-2', argsHash: 'ffffffffffffffff' }), false); // wrong argsHash cannot approve
  assert.equal(settle('ev-hash-1', true, { runId: 'run-other', argsHash: hash }), false); // wrong runId
  assert.equal(settle('ev-hash-1', true, { runId: 'run-2', argsHash: hash }), true);
  assert.equal(await p1, true);
  assert.equal(settle('ev-hash-1', true, { runId: 'run-2', argsHash: hash }), false); // replay blocked

  const p2 = waitApproval('ev-hash-2', 'run-2', hash);
  assert.equal(settle('ev-hash-2', false, { runId: 'run-2', argsHash: 'ffffffffffffffff' }), false); // explicit wrong hash rejected
  assert.equal(settle('ev-hash-2', false, { runId: 'run-2' }), true); // fail-safe reject without hash succeeds
  assert.equal(await p2, false);
});
