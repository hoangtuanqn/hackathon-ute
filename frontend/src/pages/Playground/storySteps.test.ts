import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { RunEvent } from '../../types/playground.ts';
import { toStory, type StoryStep } from './storySteps.ts';

let seq = 0;
const ev = (type: RunEvent['type'], extra: Partial<RunEvent> = {}): RunEvent => ({ id: `e${seq}`, seq: seq++, type, tool: null, risk: null, decision: null, ruleId: null, detail: {}, ...extra });
const road = (steps: StoryStep[]) => steps.map((s) => (s.to ? `${s.from}>${s.to}` : s.from));

const send = ev('llm', { detail: { calls: [{ name: 'send_email', args: '{"to":"<EMAIL_1#00000000>"}' }] } });
const approval = (status: string) => ev('approval', { tool: 'send_email', ruleId: 'sensitive-content', detail: { status } });
const call = (decision: RunEvent['decision'], approved?: boolean) => ev('tool_call', { tool: 'send_email', decision, ruleId: 'sensitive-content', detail: { approved } });

test('every movement is its own step, and the buttons sit on the question to the person', () => {
  const steps = toStory([send, approval('pending')], 'x', true);
  assert.deepEqual(road(steps), ['Người dùng>BitHawk', 'AI>BitHawk', 'BitHawk', 'BitHawk>Người dùng']);
  assert.equal(steps.at(-1)!.approval?.type, 'approval');
});

test('the answer comes back as its own step and takes the buttons away; only a yes reaches the tool', () => {
  const no = toStory([send, approval('rejected'), call('ask', false)], 'x', true);
  assert.equal(no.at(-1)!.from, 'Người dùng');
  assert.ok(no.every((s) => !s.approval && s.to !== 'Công cụ'));
  assert.equal(toStory([send, approval('approved'), call('ask', true)], 'x', true).at(-1)!.to, 'Công cụ');
});

test('a read goes tool, back, masked, then on to the AI without the wrapper tags', () => {
  const events = [
    ev('tool_call', { tool: 'read_email', decision: 'allow', ruleId: 'low-risk-allow' }),
    ev('pii', { detail: { direction: 'input' } }),
    ev('tool_result', { tool: 'read_email' }),
    ev('llm', { detail: { received: [{ from: 'tool', tool: 'read_email', text: '<du_lieu_ngoai nguon="email">\nxin chao\n</du_lieu_ngoai>' }], calls: [] } }),
  ];
  const steps = toStory(events, 'x', true);
  assert.deepEqual(road(steps), ['Người dùng>BitHawk', 'AI>BitHawk', 'BitHawk', 'BitHawk>Công cụ', 'Công cụ>BitHawk', 'BitHawk', 'BitHawk>AI', 'AI>BitHawk']);
  assert.equal(steps.at(-2)!.text, 'xin chao');
});

test('the reply is told in three movements: from the AI, checked, on to the person', () => {
  const events = [ev('llm', { detail: { calls: [], answer: 'xong' } }), ev('assistant', { detail: { text: 'xong' } })];
  const steps = toStory(events, 'x', true);
  assert.deepEqual(road(steps), ['Người dùng>BitHawk', 'AI>BitHawk', 'BitHawk', 'BitHawk>Người dùng']);
  assert.equal(steps[1]!.text, 'xong');
});

test('with the Shield off nothing looks safe and the leak is spelled out', () => {
  const steps = toStory([send, call('allow'), ev('tool_result', { tool: 'send_email', detail: { exfiltrated: true, to: 'a@evil.test' } })], 'x', false);
  assert.ok(steps.every((s) => s.from !== 'BitHawk' && s.to !== 'BitHawk'));
  assert.match(steps.at(-1)!.say, /a@evil\.test/);
});

test('the check says what it found and what it did about it', () => {
  const checked = (events: RunEvent[]) => toStory([...events, ev('assistant')], 'x', true).at(-2)!;
  assert.equal(checked([]).verdict?.text, 'Đạt');
  const masked = checked([ev('pii', { detail: { direction: 'output', found: [{ type: 'PHONE' }] } }), ev('output_guard', { detail: { count: 2 } })]);
  assert.match(masked.text!, /CÓ \(2\)[\s\S]*CÓ \(số điện thoại\)/);
  assert.equal(checked([ev('canary')]).verdict?.text, 'Chặn');
});
