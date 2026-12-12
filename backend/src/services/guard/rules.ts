// Pure rules of the API guard: what to suggest from a sample, what to accept, what to hide.
import { Shield } from '@bithawk/shield';
import { z } from 'zod';
import type { GuardRoute, Sample } from '../../rules/requests/guard.request.js';

const shield = new Shield();
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]/g, '');
const SENSITIVE_KEY = /name|hoten|phone|sdt|mobile|address|diachi|email|account|stk|cccd|cmnd|card|password|secret|token/;
const OWNER_KEY = /^(userid|ownerid|customerid|accountid)$/;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Every key with its value, at any depth. */
function* entries(v: unknown, depth = 0): Generator<[string, unknown]> {
  if (depth > 6) return;
  if (Array.isArray(v)) for (const x of v) yield* entries(x, depth + 1);
  else if (isObject(v)) for (const [k, x] of Object.entries(v)) {
    yield [k, x];
    yield* entries(x, depth + 1);
  }
}

const typeOf = (v: unknown) => (Array.isArray(v) ? 'array' : typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : isObject(v) ? 'object' : 'string');

/** Guess a route's config from one example. A person reviews it: these are suggestions, not the truth. */
export function suggestRoute(s: Sample): GuardRoute {
  const sensitive = new Set<string>();
  let ownerField: string | undefined;
  for (const [key, value] of entries(s.response)) {
    const name = fold(key);
    if (OWNER_KEY.test(name)) ownerField ??= key;
    else if (value !== null && typeof value !== 'object' && (SENSITIVE_KEY.test(name) || shield.redact(String(value)) !== String(value))) sensitive.add(key);
  }
  return {
    method: s.method,
    path: s.path.split('/').map((seg) => (/\d/.test(seg) && !/^v\d+$/.test(seg) ? ':id' : seg)).join('/'),
    ownerField,
    sensitive: [...sensitive],
    body: s.requestBody ? Object.fromEntries(Object.entries(s.requestBody).map(([k, v]) => [k, typeOf(v)])) : undefined,
  };
}

// no '%', '.', or '/' tricks: a parameter is a plain id, so it cannot walk to another upstream path
const PARAM = /^[A-Za-z0-9_-]{1,64}$/;

export function matchRoute(routes: GuardRoute[], method: string, path: string): GuardRoute | undefined {
  const got = path.split('/');
  return routes.find((r) => {
    const want = r.path.split('/');
    return r.method === method && want.length === got.length && want.every((seg, i) => (seg.startsWith(':') ? PARAM.test(got[i]!) : seg === got[i]));
  });
}

const FIELD = { string: z.string().max(2000), number: z.number(), boolean: z.boolean(), array: z.array(z.unknown()).max(100), object: z.record(z.string(), z.unknown()) };

/** Only declared fields with the declared type get through (no mass assignment). */
// shortcut: nested objects and arrays are type-checked at the top level only; declare nested schemas when an API needs them
export function checkBody(route: GuardRoute, body: unknown) {
  const shape = Object.fromEntries(Object.entries(route.body ?? {}).map(([k, t]) => [k, FIELD[t].optional()]));
  return z.strictObject(shape).safeParse(body ?? {});
}

/** The record (or every record in a list) must belong to the caller. A missing owner field counts as not theirs. */
export function ownedBy(data: unknown, field: string, userId: string): boolean {
  if (Array.isArray(data)) return data.every((x) => ownedBy(x, field, userId));
  return isObject(data) && Object.hasOwn(data, field) && String(data[field]) === userId;
}

const stars = (word: string) => word[0] + '*'.repeat(word.length - 1);
export function partial(value: string): string {
  if (/\s/.test(value)) return value.split(/(\s+)/).map((w) => (/\s/.test(w) || !w ? w : stars(w))).join('');
  return value.length > 5 ? value.slice(0, 3) + '*'.repeat(value.length - 5) + value.slice(-2) : stars(value || '*');
}

/** Hides declared fields, then the same values wherever else they show up, then anything a pattern recognises. */
export function maskResponse(data: unknown, sensitive: string[]): unknown {
  const fields = new Set(sensitive);
  const known = [...entries(data)].filter(([k, v]) => fields.has(k) && (typeof v === 'string' || typeof v === 'number') && String(v).length >= 3).map(([, v]) => String(v));
  known.sort((a, b) => b.length - a.length);
  const walk = (v: unknown, key: string, depth: number): unknown => {
    if (depth > 6) return '[cut]'; // never pass on what was not inspected
    if (fields.has(key) && v !== null && v !== undefined) return typeof v === 'object' ? '***' : partial(String(v));
    if (Array.isArray(v)) return v.map((x) => walk(x, key, depth + 1));
    if (isObject(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k, depth + 1)]));
    return typeof v === 'string' ? shield.redact(known.reduce((s, k) => s.split(k).join(partial(k)), v)) : v;
  };
  return walk(data, '', 0);
}
