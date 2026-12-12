import { createHash } from 'node:crypto';

const MAX_DEPTH = 12;

/** Recursively canonicalize tool arguments (NFKC, trimmed strings, omitted null/undefined object entries, sorted keys). */
export function canonicalizeArgs(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value.normalize('NFKC').trim();
  if (typeof value === 'number') return Number.isFinite(value) ? (Object.is(value, -0) ? 0 : value) : null;
  if (typeof value === 'boolean') return value;
  if (depth >= MAX_DEPTH) return String(value);
  if (Array.isArray(value)) return value.map((item) => canonicalizeArgs(item, depth + 1));
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined && v !== null)
      .map(([k, v]) => [k.normalize('NFKC').trim(), canonicalizeArgs(v, depth + 1)] as const)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return Object.fromEntries(entries);
  }
  return String(value);
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalizeArgs(value));
}

export function hashToolArgs(tool: string, args: unknown): string {
  return createHash('sha256')
    .update(`${tool.normalize('NFKC').trim()}:${canonicalJson(args ?? null)}`)
    .digest('hex')
    .slice(0, 16);
}
