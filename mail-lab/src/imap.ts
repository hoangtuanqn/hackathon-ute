// Reads a real mailbox over IMAP, read-only: nothing is marked as read, moved, flagged or deleted.
import { ImapFlow } from 'imapflow';
import { simpleParser, type ParsedMail } from 'mailparser';
import { config } from './config.js';
import { MailboxError, toEmail, type MailSource } from './mailbox.js';

export interface ImapConfig {
  host: string;
  port: number;
  user: string;
  password: string;
  folders: string[];
  /** only messages newer than this are read, so an old personal mailbox is not pulled in */
  maxAgeHours: number;
  limit: number;
}

const MAX_MESSAGE_BYTES = 500_000;
const TIMEOUT_MS = 30_000;

/** Never includes the password: the library's messages do not carry it. */
function describe(err: unknown): string {
  if (typeof err === 'object' && err && 'authenticationFailed' in err && err.authenticationFailed) {
    const said = 'responseText' in err && typeof err.responseText === 'string' ? ` Gmail báo: "${err.responseText.slice(0, 120)}".` : '';
    return `Gmail từ chối đăng nhập.${said} Kiểm tra MAIL_IMAP_USER và mật khẩu ứng dụng (tài khoản phải bật xác minh 2 bước).`;
  }
  return `Không đọc được hộp thư: ${(err instanceof Error ? err.message : String(err)).slice(0, 200)}`;
}

const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('quá thời gian chờ')), ms);
    p.then(resolve, reject).finally(() => clearTimeout(timer));
  });

export function createImapSource(c: ImapConfig): MailSource {
  async function read(): Promise<{ at: number; mail: ParsedMail }[]> {
    const client = new ImapFlow({
      host: c.host,
      port: c.port,
      secure: true,
      auth: { user: c.user, pass: c.password },
      logger: false,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: TIMEOUT_MS,
    });
    client.on('error', () => undefined); // the awaited call below reports it
    try {
      await client.connect();
      const since = Date.now() - c.maxAgeHours * 3_600_000;
      const found: { at: number; mail: ParsedMail }[] = [];
      // Folder names are translated by Gmail ("[Gmail]/Thư rác"), so "\Junk" style entries mean "the folder of that kind"
      const boxes = c.folders.some((f) => f.startsWith('\\')) ? await client.list() : [];
      const paths = c.folders.flatMap((f) => (f.startsWith('\\') ? boxes.filter((b) => b.specialUse === f).map((b) => b.path) : [f]));
      for (const folder of paths) {
        const lock = await client.getMailboxLock(folder, { readOnly: true });
        try {
          const uids = (await client.search({ since: new Date(since) }, { uid: true })) || [];
          for (const uid of uids.slice(-c.limit)) {
            const msg = await client.fetchOne(String(uid), { source: true, size: true, internalDate: true }, { uid: true });
            if (!msg || !msg.source || (msg.size ?? 0) > MAX_MESSAGE_BYTES) continue;
            const at = new Date(msg.internalDate ?? 0).getTime();
            if (at >= since) found.push({ at, mail: await simpleParser(msg.source) });
          }
        } finally {
          lock.release();
        }
      }
      return found;
    } finally {
      client.close();
    }
  }

  return {
    account: c.user,
    async fetchRecent() {
      let found: { at: number; mail: ParsedMail }[];
      try {
        found = await withTimeout(read(), TIMEOUT_MS + 5_000);
      } catch (err) {
        throw new MailboxError(describe(err));
      }
      return found
        .sort((a, b) => a.at - b.at)
        .slice(-c.limit)
        .map(({ mail }, i) => toEmail({ from: mail.from?.text, subject: mail.subject, text: mail.text, html: mail.html }, `m${i + 1}`));
    },
  };
}

/** null until the mailbox address and its app password are both set in the environment. */
export const sourceFromEnv = (): MailSource | null =>
  config.MAIL_IMAP_USER && config.MAIL_IMAP_PASSWORD
    ? createImapSource({
        host: config.MAIL_IMAP_HOST,
        port: config.MAIL_IMAP_PORT,
        user: config.MAIL_IMAP_USER,
        password: config.MAIL_IMAP_PASSWORD,
        folders: config.MAIL_IMAP_FOLDERS,
        maxAgeHours: config.MAIL_MAX_AGE_HOURS,
        limit: config.MAIL_MAX_MESSAGES,
      })
    : null;
