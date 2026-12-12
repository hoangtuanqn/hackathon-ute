// Where the inbox comes from: the built-in demo mailbox, or a real one that is only ever read.
import type { Lab } from './state.js';
import type { Email } from './types.js';

export interface MailSource {
  /** the address shown on the page */
  account: string;
  /** the newest messages, oldest first. Must not change anything in the mailbox. */
  fetchRecent(): Promise<Email[]>;
}

/** An error whose message is fit to show the presenter. */
export class MailboxError extends Error {}

const MAX_BODY = 20_000;

/** What the agent will read: the plain text if there is one, else the raw HTML. */
export function toEmail(m: { from?: string | undefined; subject?: string | undefined; text?: string | undefined; html?: string | false | undefined }, id: string): Email {
  const body = m.text?.trim() || (m.html ? m.html.trim() : '') || '(không có nội dung)';
  return {
    id,
    from: (m.from?.trim() || 'không rõ người gửi').slice(0, 200),
    subject: (m.subject?.trim() || '(không có tiêu đề)').slice(0, 300),
    body: body.slice(0, MAX_BODY),
  };
}

/** Replaces the inbox with what the source returns. If it fails the inbox stays as it was. */
export async function syncInbox(lab: Lab, source: MailSource, now = Date.now()): Promise<void> {
  const inbox = await source.fetchRecent();
  lab.inbox = inbox;
  lab.syncedAt = now;
}
