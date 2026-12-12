import { z } from 'zod';

const text = z.string().max(200_000);
const names = z.array(z.string().min(1).max(200)).max(50);

const toolsPolicy = z
  .record(
    z.string().min(1).max(64),
    z.object({
      risk: z.enum(['low', 'medium', 'high']),
      params: names.optional(),
      allowed: names.optional(),
      effect: z.enum(['read', 'write', 'external', 'financial']).optional(),
    }),
  )
  .refine((t) => Object.keys(t).length <= 50, 'At most 50 tools');
export type ToolsPolicy = z.infer<typeof toolsPolicy>;

export const createSessionBody = z.object({ tools: toolsPolicy.optional(), generalize: z.boolean().optional() }).default({});
export type CreateSessionBody = z.infer<typeof createSessionBody>;

export const textBody = z.object({ text });
export type TextBody = z.infer<typeof textBody>;

export const externalBody = z.object({ source: z.string().min(1).max(200), content: text });
export type ExternalBody = z.infer<typeof externalBody>;

export const toolCheckBody = z.object({ tool: z.string().min(1).max(64), args: z.record(z.string(), z.unknown()).refine((a) => JSON.stringify(a).length <= 16_000, 'At most 16,000 characters') });
export type ToolCheckBody = z.infer<typeof toolCheckBody>;
