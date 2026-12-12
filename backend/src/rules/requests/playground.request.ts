import { z } from 'zod';

export const createRunBody = z.object({ prompt: z.string().trim().min(1).max(2000), shieldOn: z.boolean(), detector: z.enum(['local', 'cloud']).default('cloud') });
export type CreateRunBody = z.infer<typeof createRunBody>;

export const decisionBody = z.object({ decision: z.enum(['approve', 'reject']) });
export type DecisionBody = z.infer<typeof decisionBody>;
