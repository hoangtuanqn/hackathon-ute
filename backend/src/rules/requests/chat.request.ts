import { z } from 'zod';

export const chatBody = z.object({ message: z.string().min(1) });
export type ChatBody = z.infer<typeof chatBody>;
