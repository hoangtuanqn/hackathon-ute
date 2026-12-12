import { z } from 'zod';

export const createInvoiceBody = z.object({ plan: z.enum(['team']) });
export type CreateInvoiceBody = z.infer<typeof createInvoiceBody>;

// moving to a paid plan goes through an invoice, never through this route
export const changePlanBody = z.object({ plan: z.literal('starter') });
