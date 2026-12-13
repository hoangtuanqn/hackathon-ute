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

test('every movement is its own step, and the ASI09 approval card sits on the question to the person', () => {
  const steps = toStory([send, approval('pending')], 'x', true);
  assert.deepEqual(road(steps), ['Người dùng>BitHawk', 'AI>BitHawk', 'BitHawk', 'BitHawk>Người dùng']);
  assert.equal(steps.at(-1)!.approval?.type, 'approval');
});

test('the answer comes back as its own step; only a yes reaches the tool', () => {
  const no = toStory([send, approval('rejected'), call('ask', false)], 'x', true);
  assert.equal(no.at(-1)!.from, 'Người dùng');
  assert.ok(no.every((s) => s.to !== 'Công cụ'));
  assert.equal(toStory([send, approval('approved'), call('ask', true)], 'x', true).at(-1)!.to, 'Công cụ');
});

test('Turn-0 Intent Capsule and input PII types appear explicitly in Dễ hiểu mode', () => {
  const events = [
    ev('pii', { detail: { direction: 'input', found: [{ type: 'PHONE' }, { type: 'CCCD' }] } }),
    ev('intent', { detail: { declaredIntent: 'read_only', allowedEffects: ['read'], source: 'llm', signature: 'abcdef0123456789' } }),
    ev('user', { detail: { text: 'Số <PHONE_1#00000000>, CCCD <CCCD_1#00000000>' } }),
  ];
  const steps = toStory(events, 'Số 0912345678, CCCD 012345678901', true);
  assert.ok(steps.some((s) => s.say.includes('Intent Capsule') && s.verdict?.text === 'HMAC-SHA256'));
  assert.ok(steps.some((s) => s.say.includes('số điện thoại') && s.say.includes('CCCD')));
});

test('a read goes tool, back, external guard masked, then on to the AI without wrapper tags', () => {
  const events = [
    ev('tool_call', { tool: 'read_email', decision: 'allow', ruleId: 'low-risk-allow' }),
    ev('pii', { detail: { direction: 'input', source: 'email', found: [{ type: 'EMAIL' }] } }),
    ev('tool_result', { tool: 'read_email', detail: { source: 'email', untrusted: true } }),
    ev('llm', { detail: { received: [{ from: 'tool', tool: 'read_email', text: '<du_lieu_ngoai nguon="email">\nxin chao\n</du_lieu_ngoai>' }], calls: [] } }),
  ];
  const steps = toStory(events, 'x', true);
  assert.deepEqual(road(steps), ['Người dùng>BitHawk', 'AI>BitHawk', 'BitHawk', 'BitHawk>Công cụ', 'Công cụ>BitHawk', 'BitHawk', 'BitHawk>AI', 'AI>BitHawk']);
  assert.equal(steps.at(-2)!.text, 'xin chao');
  assert.match(steps[5]!.say, /UNTRUSTED/);
});

test('the reply is told in three movements: from the AI, checked, on to the person', () => {
  const events = [
    ev('llm', { detail: { calls: [], answer: 'xong <PHONE_1#abcdef01>' } }),
    ev('assistant', { detail: { text: 'xong 0912345678', outputCheck: { canaryBlocked: false, markdownBlockedCount: 0, outputPiiTypes: [], restoredCount: 1, restoreExternal: true } } }),
  ];
  const steps = toStory(events, 'x', true);
  assert.deepEqual(road(steps), ['Người dùng>BitHawk', 'AI>BitHawk', 'BitHawk', 'BitHawk>Người dùng']);
  assert.match(steps[2]!.text!, /Khôi phục 1 mã Token Vault/);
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
