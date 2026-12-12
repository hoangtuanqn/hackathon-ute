import { z } from 'zod';

export const prefsBody = z.object({ notifyApprovals: z.boolean().optional(), notifyBlocks: z.boolean().optional() }).refine((v) => Object.keys(v).length > 0, 'Nothing to update');
export type PrefsBody = z.infer<typeof prefsBody>;
