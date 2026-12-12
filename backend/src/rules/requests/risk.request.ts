import { z } from 'zod';

const flag = z.boolean().optional();
const names = z.array(z.string().trim().min(1).max(100)).max(10).optional();

export const riskCheckBody = z.object({
  tools: z
    .array(
      z.object({
        name: z.string().regex(/^[\w.-]{1,64}$/, 'Tool name: letters, digits, _ . - only'),
        readsUntrusted: flag,
        readsSensitive: flag,
        egress: flag,
        destructive: flag,
        financial: flag,
        runsCode: flag,
        params: names,
        allowed: names,
      }),
    )
    .min(1)
    .max(30),
});
export type RiskCheckBody = z.infer<typeof riskCheckBody>;
