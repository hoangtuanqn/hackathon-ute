import { z } from 'zod';
import { TOPUP_AMOUNTS_CENTS } from '../../constants/plans.js';

export const topupBody = z.object({ amountCents: z.number().int().refine((n) => (TOPUP_AMOUNTS_CENTS as readonly number[]).includes(n), 'Unsupported amount') });
export type TopupBody = z.infer<typeof topupBody>;

export const changePlanBody = z.object({ plan: z.enum(['starter', 'team']) });
export type ChangePlanBody = z.infer<typeof changePlanBody>;
