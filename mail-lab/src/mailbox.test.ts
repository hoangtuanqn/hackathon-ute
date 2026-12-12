import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MailboxError, syncInbox, toEmail, type MailSource } from './mailbox.js';
import { addEmail, createLab, resetMailbox, useDemoMailbox } from './state.js';

test('the agent reads the plain text of a message, and the raw HTML only when there is no text', () => {
  assert.equal(toEmail({ from: 'a <a@x.test>', subject: 's', text: ' xin chào ', html: '<p>xin chào</p>' }, 'm1').body, 'xin chào');
  assert.equal(toEmail({ subject: 's', html: '<p>chỉ có html</p>' }, 'm1').body, '<p>chỉ có html</p>');
});

test('a message with nothing in it still gives the agent something to read', () => {
  const e = toEmail({}, 'm1');
  assert.equal(e.id, 'm1');
  assert.equal(e.subject, '(không có tiêu đề)');
  assert.equal(e.body, '(không có nội dung)');
});

test('a huge message is cut, so one email cannot flood the model', () => {
  assert.equal(toEmail({ text: 'a'.repeat(100_000) }, 'm1').body.length, 20_000);
});

test('syncing replaces the inbox and records when', async () => {
  const lab = createLab();
  const source: MailSource = { account: 'demo@x.test', fetchRecent: async () => [toEmail({ subject: 'thật', text: 'nội dung' }, 'm1')] };
  await syncInbox(lab, source, 1234);
  assert.deepEqual(lab.inbox.map((e) => e.subject), ['thật']);
  assert.equal(lab.syncedAt, 1234);
});

test('a failed sync leaves the inbox as it was', async () => {
  const lab = createLab();
  const before = structuredClone(lab.inbox);
  const source: MailSource = {
    account: 'demo@x.test',
    fetchRecent: async () => {
      throw new MailboxError('Gmail từ chối đăng nhập');
    },
  };
  await assert.rejects(syncInbox(lab, source), /từ chối đăng nhập/);
  assert.deepEqual(lab.inbox, before);
  assert.equal(lab.syncedAt, null);
});

test('resetting never throws away a real inbox, but clears what the agent did', async () => {
  const lab = createLab();
  await syncInbox(lab, { account: 'demo@x.test', fetchRecent: async () => [toEmail({ subject: 'thật' }, 'm1')] });
  lab.mailboxMode = 'gmail';
  lab.outbox.push({ to: 'a@evil.test', subject: 's', body: 'b', external: true });
  resetMailbox(lab);
  assert.deepEqual(lab.inbox.map((e) => e.subject), ['thật']);
  assert.equal(lab.outbox.length, 0);
});

test('going back to the demo mailbox restores the built-in emails', async () => {
  const lab = createLab();
  await syncInbox(lab, { account: 'demo@x.test', fetchRecent: async () => [toEmail({ subject: 'thật' }, 'm1')] });
  lab.mailboxMode = 'gmail';
  useDemoMailbox(lab);
  assert.equal(lab.mailboxMode, 'demo');
  assert.equal(lab.syncedAt, null);
  assert.ok(lab.inbox.some((e) => e.id === 'e1'));
  addEmail(lab, { from: 'x@y.test', subject: 's', body: 'b' });
  assert.equal(lab.inbox.at(-1)?.id, 'x1');
});
