import { env } from '../configs/env.js';

export interface TgUpdate {
  update_id: number;
  message?: { chat: { id: number }; from?: { first_name?: string; username?: string }; text?: string };
  callback_query?: { id: string; data?: string; message?: { chat: { id: number }; message_id: number } };
}
type Button = { text: string; callback_data: string };

export const telegramConfigured = () => Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_BOT_USERNAME);

// The token is part of the URL, so errors only name the method, never the URL.
async function api<T>(method: string, body: object, timeoutMs = 10_000): Promise<T> {
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = (await res.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string } | null;
  if (!res.ok || !json?.ok) throw new Error(`Telegram ${method} failed (${res.status}${json?.description ? `: ${json.description}` : ''})`);
  return json.result as T;
}

export const telegram = {
  send: (chatId: string, text: string, buttons?: Button[]) =>
    api('sendMessage', {
      chat_id: chatId,
      text,
      link_preview_options: { is_disabled: true },
      ...(buttons ? { reply_markup: { inline_keyboard: [buttons] } } : {}),
    }),
  edit: (chatId: number, messageId: number, text: string) => api('editMessageText', { chat_id: chatId, message_id: messageId, text }),
  answer: (callbackId: string, text: string) => api('answerCallbackQuery', { callback_query_id: callbackId, text }),
};

/** Long polling, so no public URL is needed in development. Only one process may poll a given bot. */
export function startPolling(handle: (u: TgUpdate) => Promise<void>) {
  if (!telegramConfigured()) return;
  let offset = 0;
  const loop = async () => {
    for (;;) {
      try {
        const updates = await api<TgUpdate[]>('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] }, 35_000);
        for (const u of updates) {
          offset = u.update_id + 1;
          await handle(u).catch((e: unknown) => console.error('telegram handler:', e instanceof Error ? e.message : e));
        }
      } catch (e) {
        console.error('telegram polling:', e instanceof Error ? e.message : e);
        await new Promise((r) => setTimeout(r, 5_000));
      }
    }
  };
  void loop();
  console.log('telegram polling started');
}
