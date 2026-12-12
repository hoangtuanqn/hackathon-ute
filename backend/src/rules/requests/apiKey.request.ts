import { z } from 'zod';

export const createApiKeyBody = z.object({
  name: z.string().trim().min(1).max(100),
  expiresAt: z.iso.datetime().pipe(z.coerce.date()).refine((d) => d > new Date(), 'Must be in the future').optional(),
});
export type CreateApiKeyBody = z.infer<typeof createApiKeyBody>;

export const updateApiKeyBody = z.object({ status: z.enum(['active', 'disabled']) });
export type UpdateApiKeyBody = z.infer<typeof updateApiKeyBody>;
