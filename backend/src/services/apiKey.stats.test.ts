import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarize, type RequestRow } from './apiKey.stats.js';

const now = new Date('2026-12-12T03:00:00Z'); // 10:00 in Vietnam
const row = (over: Partial<RequestRow> = {}): RequestRow => ({ createdAt: now, endpoint: 'POST /api/v1/shield/sessions/sess_1/tool-check', status: 200, blocked: false, apiKeyId: 'k1', ...over });
const keys = [{ id: 'k1', name: 'production', hint: 'sk-bh-abc…WXYZ' }];

test('requests are counted per day in Vietnam time, split into passed, blocked and failed', () => {
  const s = summarize([row(), row({ blocked: true }), row({ blocked: true, status: 403 }), row({ status: 500 }), row({ createdAt: new Date('2026-12-11T17:30:00Z') }), row({ createdAt: new Date('2026-12-11T16:59:00Z') })], keys, now);
  assert.equal(s.days.length, 30);
  assert.deepEqual(s.days.at(-1), { date: '2026-12-12', ok: 2, blocked: 2, error: 1 });
  assert.deepEqual(s.days.at(-2), { date: '2026-12-11', ok: 1, blocked: 0, error: 0 });
  assert.deepEqual([s.total, s.blocked, s.errors], [6, 2, 1]);
});

test('requests older than 30 days are left out', () => {
  const s = summarize([row({ createdAt: new Date('2026-11-01T00:00:00Z') })], keys, now);
  assert.equal(s.total, 0);
  assert.deepEqual(s.byKey, []);
});

test('requests are ranked by function and by key', () => {
  const ep = (endpoint: string) => row({ endpoint });
  const s = summarize(
    [
      ep('POST /api/v1/shield/sessions'),
      ep('DELETE /api/v1/shield/sessions/sess_1'),
      ep('POST /api/v1/shield/sessions/sess_1/input'),
      ep('GET /api/v1/guard/proxy/abc/orders/1'),
      ep('POST /api/v1/guard/proxy/abc/output'),
      row({ apiKeyId: null, endpoint: 'POST /api/v1/shield/nothing' }),
    ],
    keys,
    now,
  );
  assert.deepEqual(Object.fromEntries(s.byEndpoint), { 'Tạo session': 1, 'Xoá session': 1, input: 1, 'Guard proxy': 2, 'Khác': 1 });
  assert.deepEqual(s.byKey, [['production · …WXYZ', 5], ['Key đã xoá', 1]]);
});
