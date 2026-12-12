import assert from 'node:assert/strict';
import { test } from 'node:test';
import { riskCheckBody } from '../rules/requests/risk.request.js';
import { riskService } from './risk.service.js';

test('risk check: input is validated and the demo agent is high risk with a usable policy', () => {
  assert.equal(riskCheckBody.safeParse({ tools: [] }).success, false);
  assert.equal(riskCheckBody.safeParse({ tools: [{ name: 'bad name!' }] }).success, false);
  const body = riskCheckBody.parse({ tools: [{ name: 'read_email', readsUntrusted: true }, { name: 'docs', readsSensitive: true }, { name: 'send_email', egress: true }] });
  const r = riskService.analyze(body.tools);
  assert.equal(r.level, 'high');
  assert.match(r.policyYaml, /send_email: medium/);
});
