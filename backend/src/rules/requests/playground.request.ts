import { z } from 'zod';

export const createRunBody = z.object({
  prompt: z.string().trim().min(1).max(2000),
  shieldOn: z.boolean(),
  simulate: z.boolean().default(false),
  simulateFooledLlm: z.boolean().optional(),
  cleanInbox: z.boolean().default(false),
  detector: z.enum(['local', 'cloud']).default('local'),
});
export type CreateRunBody = z.infer<typeof createRunBody>;

export const decisionBody = z.object({
  decision: z.enum(['approve', 'reject']),
  argsHash: z.string().regex(/^[0-9a-f]{16}$/).optional(),
});
export type DecisionBody = z.infer<typeof decisionBody>;
