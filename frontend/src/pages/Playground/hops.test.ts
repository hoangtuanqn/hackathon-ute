import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RunEvent } from '../../types/playground.ts';
import { toHops } from './hops.ts';

let seq = 0;
const ev = (type: RunEvent['type'], extra: Partial<RunEvent> = {}): RunEvent => ({ id: `e${seq}`, seq: seq++, type, tool: null, risk: null, decision: null, ruleId: null, detail: {}, ...extra });
const road = (events: RunEvent[], shieldOn = true) => toHops(events, shieldOn).map((h) => (h.from === h.to ? `@${h.from}` : `${h.from}>${h.to}`));

const askTurn = ev('llm', { detail: { calls: [{ name: 'read_email', args: '{}' }] } });

test('one movement per step, out and back, with the injected-text warning on the way back from the tool', () => {
  const events = [ev('pii', { detail: { direction: 'input' } }), ev('intent'), ev('user'), askTurn, ev('tool_call', { tool: 'read_email', decision: 'allow' }), ev('warning'), ev('pii', { detail: { direction: 'external' } }), ev('tool_result', { tool: 'read_email' }), ev('llm', { detail: { calls: [] } }), ev('assistant')];
  assert.deepEqual(road(events), ['user>shield', '@shield', 'shield>ai', 'ai>shield', 'shield>tools', 'tools>shield', 'shield>ai', 'ai>shield', 'shield>user']);
  const back = toHops(events, true)[5]!;
  assert.deepEqual(back.events.map((e) => e.type), ['warning', 'tool_result']);
});

test('an approval goes to the person and comes back; a rejected call never reaches the tools', () => {
  const pending = [ev('approval', { tool: 'send_email', detail: { status: 'pending' } })];
  assert.deepEqual(road(pending), ['shield>user']);
  const rejected = [ev('approval', { tool: 'send_email', detail: { status: 'rejected' } }), ev('tool_call', { tool: 'send_email', decision: 'ask', detail: { approved: false } })];
  assert.deepEqual(road(rejected), ['shield>user', 'user>shield', '@shield']);
  assert.equal(toHops(rejected, true)[2]!.blocked, 'tools');
});

test('Shield off: nothing is masked or judged, and stolen data travels on to the attacker', () => {
  const events = [ev('user'), askTurn, ev('tool_call', { tool: 'send_email', decision: 'allow', ruleId: 'shield-off' }), ev('tool_result', { tool: 'send_email', detail: { exfiltrated: true } }), ev('tool_result', { tool: 'send_email' })];
  assert.deepEqual(road(events, false), ['user>shield', 'shield>ai', 'ai>shield', 'shield>tools', 'tools>attacker', 'tools>shield']);
  assert.ok(toHops(events, false).every((h) => h.tone === 'red'));
});

test('a blocked answer is stopped at BitHawk before anything is shown', () => {
  assert.deepEqual(road([ev('llm', { detail: { calls: [] } }), ev('canary'), ev('assistant', { detail: { blocked: true } })]), ['shield>ai', 'ai>shield', '@shield', 'shield>user']);
});

test('an approval that expired still comes back from the person', () => {
  const events = [ev('approval', { tool: 'send_email', detail: { status: 'pending' } }), ev('tool_call', { tool: 'send_email', decision: 'ask', detail: { approved: false } })];
  assert.deepEqual(road(events), ['shield>user', 'user>shield', '@shield']);
});

test('while running, a warning waits for its tool result instead of showing up and then moving', () => {
  assert.deepEqual(road([ev('tool_call', { tool: 'read_email', decision: 'allow' }), ev('warning')]), ['shield>tools']);
});
