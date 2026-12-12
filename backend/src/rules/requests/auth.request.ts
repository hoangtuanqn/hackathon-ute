import { z } from 'zod';

export const googleLoginBody = z.object({ idToken: z.string().min(20).max(4096) });
export type GoogleLoginBody = z.infer<typeof googleLoginBody>;
