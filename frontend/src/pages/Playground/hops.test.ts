import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RunEvent } from '../../types/playground.ts';
import { toHops } from './hops.ts';

let seq = 0;
const ev = (type: RunEvent['type'], extra: Partial<RunEvent> = {}): RunEvent => ({ id: `e${seq}`, seq: seq++, type, tool: null, risk: null, decision: null, ruleId: null, detail: {}, ...extra });
const road = (events: RunEvent[], shieldOn = true) => toHops(events, shieldOn).map((h) => (h.from === h.to ? `@${h.from}` : `${h.from}>${h.to}`));

const askTurn = ev('llm', { detail: { calls: [{ name: 'read_email', args: '{}' }] } });

test('one movement per step, preserving input PII + intent, external PII + warning, and output_check before answer', () => {
  const events = [
    ev('pii', { detail: { direction: 'input', found: [{ type: 'PHONE' }] } }),
    ev('intent', { detail: { declaredIntent: 'read_only', allowedEffects: ['read'] } }),
    ev('user'),
    askTurn,
    ev('tool_call', { tool: 'read_email', decision: 'allow' }),
    ev('warning'),
    ev('pii', { detail: { direction: 'input', source: 'email', found: [{ type: 'EMAIL' }] } }),
    ev('tool_result', { tool: 'read_email', detail: { source: 'email', untrusted: true } }),
    ev('llm', { detail: { calls: [], answer: 'xong' } }),
    ev('assistant', { detail: { text: 'xong', blocked: false } }),
  ];
  const hops = toHops(events, true);
  assert.deepEqual(road(events), ['user>shield', '@shield', 'shield>ai', 'ai>shield', 'shield>tools', 'tools>shield', 'shield>ai', 'ai>shield', '@shield', 'shield>user']);
  assert.deepEqual(hops[1]!.events.map((e) => e.type), ['user', 'pii', 'intent']);
  assert.deepEqual(hops[5]!.events.map((e) => e.type), ['warning', 'pii', 'tool_result']);
  assert.equal(hops[8]!.kind, 'output_check');
});

test('an approval goes to the person and comes back; a rejected call never reaches the tools', () => {
  const pending = [ev('approval', { tool: 'send_email', detail: { status: 'pending' } })];
  assert.deepEqual(road(pending), ['shield>user']);
  const rejected = [ev('approval', { tool: 'send_email', detail: { status: 'rejected' } }), ev('tool_call', { tool: 'send_email', decision: 'ask', detail: { approved: false } })];
  assert.deepEqual(road(rejected), ['shield>user', 'user>shield', '@shield']);
  assert.equal(toHops(rejected, true)[2]!.blocked, 'tools');
});

test('Shield off: nothing is masked or judged, single exfil tool_result travels straight to the attacker', () => {
  const events = [ev('user'), askTurn, ev('tool_call', { tool: 'send_email', decision: 'allow', ruleId: 'shield-off' }), ev('tool_result', { tool: 'send_email', detail: { exfiltrated: true } })];
  assert.deepEqual(road(events, false), ['user>shield', 'shield>ai', 'ai>shield', 'shield>tools', 'tools>attacker']);
  assert.ok(toHops(events, false).every((h) => h.tone === 'red'));
});

test('a blocked answer is caught in output_check before anything is shown', () => {
  const hops = toHops([ev('llm', { detail: { calls: [] } }), ev('canary'), ev('assistant', { detail: { blocked: true } })], true);
  assert.deepEqual(hops.map((h) => h.kind), ['send', 'propose', 'output_check', 'answer']);
  assert.equal(hops[2]!.tone, 'red');
});

test('an approval that expired still comes back from the person', () => {
  const events = [ev('approval', { tool: 'send_email', detail: { status: 'pending' } }), ev('tool_call', { tool: 'send_email', decision: 'ask', detail: { approved: false } })];
  assert.deepEqual(road(events), ['shield>user', 'user>shield', '@shield']);
});

test('while running, a warning waits for its tool result instead of showing up and then moving', () => {
  assert.deepEqual(road([ev('tool_call', { tool: 'read_email', decision: 'allow' }), ev('warning')]), ['shield>tools']);
});
