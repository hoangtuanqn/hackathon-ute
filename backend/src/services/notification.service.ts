import { randomBytes } from 'node:crypto';
import { env } from '../configs/env.js';
import { notificationRepository as repo } from '../repositories/notification.repositories.js';
import { runRepository } from '../repositories/run.repositories.js';
import { AppError } from '../utils/appError.js';
import { billingService } from './billing.service.js';
import { settle } from './playground/approvals.js';
import { telegram, telegramConfigured, type TgUpdate } from './telegram.client.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no look-alikes
const newCode = () => [...randomBytes(8)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');

export interface NotifyEvent {
  kind: 'approval' | 'block';
  eventId?: string;
  tool: string;
  risk: string;
  reason: string;
  argsHash?: string;
  userPrompt?: string;
  intentDrift?: boolean;
  previewParams?: { path: string; value: string; origin: string; source?: string }[];
}

async function assertTelegramPlan(userId: string) {
  if (!(await billingService.account(userId)).plan.telegram) throw new AppError(402, 'Telegram notifications are part of the Team plan. Upgrade to enable them.');
}

export const notificationService = {
  async status(userId: string) {
    const [s, acc] = await Promise.all([repo.get(userId), billingService.account(userId)]);
    return {
      botConfigured: telegramConfigured(),
      planAllowsTelegram: acc.plan.telegram,
      telegram: { linked: Boolean(s.telegramChatId), name: s.telegramName },
      notifyApprovals: s.notifyApprovals,
      notifyBlocks: s.notifyBlocks,
    };
  },

  async createLinkCode(userId: string) {
    if (!telegramConfigured()) throw new AppError(503, 'Telegram bot is not configured on this server');
    await assertTelegramPlan(userId);
    const code = newCode();
    await repo.createCode(userId, code, new Date(Date.now() + 10 * 60_000));
    return { code, deepLink: `https://t.me/${env.TELEGRAM_BOT_USERNAME}?start=${code}`, expiresInMinutes: 10 };
  },

  async updatePrefs(userId: string, data: { notifyApprovals?: boolean; notifyBlocks?: boolean }) {
    await repo.updatePrefs(userId, data);
    return this.status(userId);
  },

  async unlink(userId: string) {
    await repo.unlink(userId);
    return this.status(userId);
  },

  async sendTest(userId: string) {
    const s = await repo.get(userId);
    if (!telegramConfigured() || !s.telegramChatId) throw new AppError(409, 'Telegram is not linked');
    await telegram.send(s.telegramChatId, 'BitHawk test message: notifications are working.').catch(() => { throw new AppError(502, 'Telegram did not accept the message'); });
    return { ok: true };
  },

  /** Best effort: a failed notification must never break a run. */
  async notify(userId: string, e: NotifyEvent) {
    try {
      if (!telegramConfigured()) return;
      const [s, acc] = await Promise.all([repo.get(userId), billingService.account(userId)]);
      if (!s.telegramChatId || !acc.plan.telegram) return;
      if (e.kind === 'approval' && s.notifyApprovals && e.eventId) {
        const paramsLine = e.previewParams?.length
          ? `\nParams:\n${e.previewParams.map((p) => `- ${p.path}: ${p.value} [${p.origin}${p.source ? `:${p.source}` : ''}]`).join('\n')}`
          : '';
        const intentLine = e.userPrompt ? `\nUser Intent: ${e.userPrompt}${e.intentDrift ? ' [GOAL DRIFT]' : ''}` : '';
        const hashSuffix = e.argsHash ? ` #${e.argsHash.slice(0, 8)}` : '';
        await telegram.send(s.telegramChatId, `Approval needed (Policy Engine)\nTool: ${e.tool} (risk ${e.risk})${hashSuffix}${intentLine}${paramsLine}\n${e.reason}`, [
          { text: 'Approve', callback_data: `ap:${e.eventId}:y` },
          { text: 'Reject', callback_data: `ap:${e.eventId}:n` },
        ]);
      } else if (e.kind === 'block' && s.notifyBlocks) {
        await telegram.send(s.telegramChatId, `Blocked\nTool: ${e.tool} (risk ${e.risk})\n${e.reason}`);
      }
    } catch (err) {
      console.error('notify failed:', err instanceof Error ? err.message : err);
    }
  },

  /** Handles /start CODE (account linking) and the Approve/Reject buttons. */
  async handleUpdate(u: TgUpdate) {
    const m = u.message;
    if (m?.text?.startsWith('/start')) {
      const chatId = String(m.chat.id);
      const code = m.text.split(/\s+/)[1];
      const userId = code ? await repo.consumeCode(code.toUpperCase()) : null;
      if (!userId) return void (await telegram.send(chatId, 'This link code is invalid or expired. Create a new one in BitHawk > Settings.'));
      await repo.link(userId, chatId, m.from?.username ? `@${m.from.username}` : (m.from?.first_name ?? null));
      return void (await telegram.send(chatId, 'Linked. You will get BitHawk approvals here.'));
    }

    const q = u.callback_query;
    const parts = q?.data?.split(':');
    if (!q || parts?.length !== 3 || parts[0] !== 'ap' || !q.message) return;
    const chatId = String(q.message.chat.id);
    // only the chat linked to the run's owner may decide
    const [linked, event] = await Promise.all([repo.userByChat(chatId), runRepository.findEvent(parts[1]!)]);
    if (!linked || !event || event.run.userId !== linked.userId) return void (await telegram.answer(q.id, 'Not allowed'));
    const approve = parts[2] === 'y';
    const detail = (event.detail && typeof event.detail === 'object' ? event.detail : null) as Record<string, unknown> | null;
    const storedHash = typeof detail?.argsHash === 'string' ? detail.argsHash : undefined;
    const done = settle(parts[1]!, approve, { runId: event.runId, argsHash: storedHash });
    await telegram.answer(q.id, done ? (approve ? 'Approved' : 'Rejected') : 'Already decided or expired');
    await telegram.edit(q.message.chat.id, q.message.message_id, `${done ? (approve ? 'Approved' : 'Rejected') : 'Expired'}: this request is closed.`).catch(() => undefined);
  },
};
