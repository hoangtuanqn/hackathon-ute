import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toolsFromPolicyYaml } from './policy.js';

// what BitHawk's "Quét rủi ro agent" page produces
const SUGGESTED = `# Policy gợi ý do BitHawk sinh ra.
mode: monitor
default: ask
maxCalls: 30
tools:
  read_email: low
  search_docs: low
  send_email:
    risk: medium
    params:
      - to
      - cc
`;

test('reads the shorthand and the object form of a tool', () => {
  const { tools } = toolsFromPolicyYaml(SUGGESTED);
  assert.deepEqual(tools.read_email, { risk: 'low' });
  assert.deepEqual(tools.send_email, { risk: 'medium', params: ['to', 'cc'] });
});

test('says which keys the public API will not take', () => {
  assert.deepEqual(toolsFromPolicyYaml(SUGGESTED).ignored, ['mode', 'default', 'maxCalls']);
});

test('keeps a destination allowlist', () => {
  const { tools } = toolsFromPolicyYaml('tools:\n  send_email: { risk: medium, allowed: ["@shopabc.test"] }');
  assert.deepEqual(tools.send_email?.allowed, ['@shopabc.test']);
});

test('rejects text that is not a policy, with a message for the presenter', () => {
  assert.throws(() => toolsFromPolicyYaml('a: [unclosed'), /Không đọc được YAML/);
  assert.throws(() => toolsFromPolicyYaml('hello'), /tools/);
  assert.throws(() => toolsFromPolicyYaml('mode: monitor'), /tools/);
  assert.throws(() => toolsFromPolicyYaml('tools: {}'), /không hợp lệ/);
});

test('rejects a risk level that does not exist', () => {
  assert.throws(() => toolsFromPolicyYaml('tools:\n  send_email: critical'), /không hợp lệ/);
});

test('rejects unknown fields on a tool instead of dropping them silently', () => {
  assert.throws(() => toolsFromPolicyYaml('tools:\n  send_email: { risk: low, effect: external }'), /không hợp lệ/);
});
