import { z } from 'zod';

export const eventsQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  decision: z.enum(['allow', 'ask', 'block']).optional(),
});
export type EventsQuery = z.infer<typeof eventsQuery>;
