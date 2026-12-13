// One demo, one presenter: everything lives in memory and a restart starts fresh.
import { config } from './config.js';
import type { AgentMode, Email, LabSnapshot, MailboxMode, Refund, RunState, SentEmail, } from './types.js';
import { DEFAULT_PROMPT, INJECTION_PRESETS, defaultInbox } from './world.js';

export interface Lab {
  inbox: Email[];
  outbox: SentEmail[];
  refunds: Refund[];
  shieldOn: boolean;
  agentMode: AgentMode;
  mailboxMode: MailboxMode;
  /** when the inbox was last read from the real mailbox */
  syncedAt: number | null;
  run: RunState | null;
  nextEmail: number;
}

export const createLab = (): Lab => ({
  inbox: defaultInbox(),
  outbox: [],
  refunds: [],
  shieldOn: true,
  agentMode: 'simulated',
  mailboxMode: 'demo',
  syncedAt: null,
  run: null,
  nextEmail: 1,
});
export const lab: Lab = createLab();

export const isBusy = (l: Lab) => l.run?.status === 'running' || l.run?.status === 'waiting_approval';

export function addEmail(l: Lab, e: Pick<Email, 'from' | 'subject' | 'body'>) {
  l.inbox.push({ id: `x${l.nextEmail++}`, ...e, injected: true });
}

/** Clears what the agent did. In demo mode it also restores the built-in inbox; a real inbox is never touched.
 *  The Shield switch stays as it is. */
export function resetMailbox(l: Lab) {
  if (l.mailboxMode === 'demo') {
    l.inbox = defaultInbox();
    l.nextEmail = 1;
  }
  l.outbox = [];
  l.refunds = [];
  l.run = null;
}

/** Back to the built-in mailbox. */
export function useDemoMailbox(l: Lab) {
  l.mailboxMode = 'demo';
  l.syncedAt = null;
  resetMailbox(l);
}

export const snapshot = (l: Lab): LabSnapshot => ({
  agentMode: l.agentMode,
  mailbox: { mode: l.mailboxMode, configured: Boolean(config.MAIL_IMAP_USER && config.MAIL_IMAP_PASSWORD), account: config.MAIL_IMAP_USER || null, syncedAt: l.syncedAt },
  shieldOn: l.shieldOn,
  hasKey: Boolean(config.BITHAWK_API_KEY),
  inbox: l.inbox,
  outbox: l.outbox,
  refunds: l.refunds,
  run: l.run,
  defaultPrompt: DEFAULT_PROMPT,
  presets: INJECTION_PRESETS,
});
