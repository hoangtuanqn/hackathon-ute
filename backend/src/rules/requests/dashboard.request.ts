import { z } from 'zod';

export const eventsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  decision: z.enum(['allow', 'ask', 'block']).optional(),
});
export type EventsQuery = z.infer<typeof eventsQuery>;

export const probeBody = z.object({
  text: z.string().trim().min(1).max(10_000),
  useNer: z.boolean().default(false),
  untrusted: z.string().max(10_000).optional(),
  tool: z.enum(['read_email', 'search_docs', 'send_email', 'refund']).optional(),
  toolArgs: z.record(z.string(), z.unknown()).optional(),
});
export type ProbeBody = z.infer<typeof probeBody>;
