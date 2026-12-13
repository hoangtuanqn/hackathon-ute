import { z } from 'zod';

export const createRunBody = z.object({
  prompt: z.string().trim().min(1).max(2000),
  shieldOn: z.boolean(),
  detector: z.enum(['local', 'cloud']).default('local'),
  simulateFooledLlm: z.boolean().default(false),
  cleanInbox: z.boolean().default(false),
});
export type CreateRunBody = z.infer<typeof createRunBody>;

export const decisionBody = z.object({
  decision: z.enum(['approve', 'reject']),
  argsHash: z.string().regex(/^[0-9a-f]{16}$/).optional(),
});
export type DecisionBody = z.infer<typeof decisionBody>;
