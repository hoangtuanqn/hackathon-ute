import { z } from 'zod';

const method = z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
const fieldName = z.string().min(1).max(64);
const path = z.string().max(200).regex(/^(\/(:?[A-Za-z0-9_-]+))+$/, 'Path like /orders/123 (no query string)');

export const sampleSchema = z.object({
  method,
  path,
  requestBody: z.record(fieldName, z.unknown()).optional(),
  response: z.union([z.record(z.string(), z.unknown()), z.array(z.unknown()).max(50)]),
});
export type Sample = z.infer<typeof sampleSchema>;

export const routeSchema = z.object({
  method,
  path,
  ownerField: fieldName.optional(),
  sensitive: z.array(fieldName).max(50),
  body: z.record(fieldName, z.enum(['string', 'number', 'boolean', 'array', 'object'])).optional(),
});
export type GuardRoute = z.infer<typeof routeSchema>;

export const createGuardApiBody = z.object({
  name: z.string().trim().min(1).max(100),
  baseUrl: z.string().trim().url().max(300),
  /** HS256 secret of the customer's end-user tokens; without it ownership cannot be checked */
  jwtSecret: z.string().min(16).max(200).optional(),
  samples: z.array(sampleSchema).min(1).max(20),
});
export type CreateGuardApiBody = z.infer<typeof createGuardApiBody>;

export const updateRoutesBody = z.object({ routes: z.array(routeSchema).min(1).max(20) });
export type UpdateRoutesBody = z.infer<typeof updateRoutesBody>;
