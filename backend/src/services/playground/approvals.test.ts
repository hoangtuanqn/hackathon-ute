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
