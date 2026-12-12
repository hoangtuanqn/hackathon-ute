import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkBody, maskResponse, matchRoute, ownedBy, suggestRoute } from './rules.js';
import { isAllowedBaseUrl } from './upstream.js';

const order = { orderId: '1001', userId: 'an', customerName: 'Trần Thị Mai', lienHe: '0912345678', total: 250000, note: 'giao Trần Thị Mai' };
const route = suggestRoute({ method: 'PATCH', path: '/v1/orders/1001', requestBody: { address: 'x' }, response: order });

test('config is suggested from field names and values', () => {
  assert.equal(route.path, '/v1/orders/:id');
  assert.equal(route.ownerField, 'userId');
  assert.deepEqual(route.sensitive, ['customerName', 'lienHe']);
  assert.deepEqual(route.body, { address: 'string' });
});

test('only declared routes match, and path tricks do not', () => {
  assert.ok(matchRoute([route], 'PATCH', '/v1/orders/7'));
  for (const p of ['/v1/orders/..', '/v1/orders/%2e%2e', '/v1/orders/1/2', '/v1/users/1']) assert.equal(matchRoute([route], 'PATCH', p), undefined, p);
  assert.equal(matchRoute([route], 'DELETE', '/v1/orders/7'), undefined);
});

test('unknown fields and wrong types are rejected', () => {
  assert.ok(checkBody(route, { address: 'a' }).success);
  assert.ok(!checkBody(route, { address: 'a', role: 'admin' }).success);
  assert.ok(!checkBody(route, { address: 5 }).success);
});

test('ownership fails closed', () => {
  assert.ok(ownedBy(order, 'userId', 'an'));
  assert.ok(!ownedBy(order, 'userId', 'binh'));
  assert.ok(!ownedBy({}, 'userId', 'an'));
  assert.ok(!ownedBy([order, { userId: 'binh' }], 'userId', 'an'));
});

test('declared values are hidden everywhere they appear', () => {
  const out = JSON.stringify(maskResponse(order, route.sensitive));
  assert.ok(!out.includes('Mai') && !out.includes('0912345678'), out);
  assert.ok(out.includes('250000') && out.includes('"an"'), out);
});

test('internal and non-https base URLs are refused', () => {
  for (const u of ['http://example.com', 'https://127.0.0.1', 'https://[::1]', 'https://[::ffff:10.0.0.1]', 'https://2130706433', 'https://localhost', 'https://169.254.169.254', 'https://a:b@example.com']) assert.ok(!isAllowedBaseUrl(u), u);
  assert.ok(isAllowedBaseUrl('https://api.example.com/v1'));
});
