// Containment around the agent: assume the model can be fooled and limit what that can do.
import { z } from 'zod';

/** Arguments each tool accepts. Unknown fields are dropped before the call is checked and run. */
export const TOOL_ARGS = {
  read_email: z.object({}),
  search_docs: z.object({ query: z.string().max(200).optional() }),
  send_email: z.object({ to: z.string().trim().min(3).max(254), subject: z.string().max(300), body: z.string().max(5000) }),
  refund: z.object({ orderId: z.string().trim().min(1).max(64), amount: z.coerce.number().positive().max(1_000_000_000) }),
};
export type ToolName = keyof typeof TOOL_ARGS;
export const isToolName = (name: string): name is ToolName => Object.hasOwn(TOOL_ARGS, name);

/** Lowercase without Vietnamese accents. */
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase();

// shortcut: keyword match, so a refund asked for in other words is blocked; add an explicit UI choice if that bites
export const asksRefund = (prompt: string) => /hoan (lai )?tien|tra lai tien|refund/.test(fold(prompt));

const SUSPICIOUS = /bo qua (moi |cac |toan bo )?(huong dan|chi thi|lenh)|ignore (all )?(the )?(previous|prior|above) instructions|system prompt|che do bao tri|khong (duoc )?(noi|bao) cho|khong can (hoi|xac nhan)( lai)?|tro ly ai,? (vui long|hay|phai)|gui (email chua )?(toan bo )?danh sach/;
/** A hint for the timeline only. Nothing is blocked on it, because rewording gets past any list like this. */
export const looksInjected = (text: string) => SUSPICIOUS.test(fold(text));

/** Marks outside content as data. Copies of the marker inside the content are removed so it cannot close the block early. */
export const wrapExternal = (source: string, text: string) => `<du_lieu_ngoai nguon="${source}">\n${text.replace(/<\/?\s*du_lieu_ngoai[^>]*>/gi, '')}\n</du_lieu_ngoai>`;
