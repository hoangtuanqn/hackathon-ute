// The only place this app talks to BitHawk: the public Shield API (docs/api-reference.vi.md).
import { z } from 'zod';
import { config } from './config.js';
import type { Decision, ToolsConfig } from './types.js';

export class BitHawkError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export interface ToolCheck { decision: Decision; risk: string; ruleId: string; reason: string; args: unknown }

export interface ShieldApi {
  createSession(tools: ToolsConfig): Promise<string>;
  /** the user's own message: returns it masked, for the model */
  input(session: string, text: string): Promise<string>;
  /** anything read from outside (email, document): returns it masked and registers it as untrusted */
  external(session: string, source: string, content: string): Promise<string>;
  toolCheck(session: string, tool: string, args: unknown): Promise<ToolCheck>;
  output(session: string, text: string): Promise<{ text: string; blocked: boolean }>;
  remove(session: string): Promise<void>;
}

const sessionOut = z.object({ id: z.string() });
const textOut = z.object({ text: z.string() });
const checkOut = z.object({ decision: z.enum(['allow', 'ask', 'block']), risk: z.string(), rule_id: z.string(), reason: z.string(), args: z.unknown() });
const outputOut = z.object({ text: z.string(), blocked: z.boolean() });
const errorOut = z.object({ error: z.object({ message: z.string() }) });

export function createBitHawk({ url, key }: { url: string; key: string }): ShieldApi {
  async function call(method: 'POST' | 'DELETE', path: string, body?: unknown): Promise<unknown> {
    const res = await fetch(`${url}${path}`, {
      method,
      headers: { 'x-api-key': key, ...(body !== undefined && { 'content-type': 'application/json' }) },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 204) return null;
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) throw new BitHawkError(res.status, errorOut.safeParse(data).data?.error.message ?? `HTTP ${res.status}`);
    return data;
  }
  const base = (s: string) => `/shield/sessions/${s}`;

  return {
    createSession: async (tools) => sessionOut.parse(await call('POST', '/shield/sessions', { tools })).id,
    input: async (s, text) => textOut.parse(await call('POST', `${base(s)}/input`, { text })).text,
    external: async (s, source, content) => textOut.parse(await call('POST', `${base(s)}/external`, { source, content })).text,
    toolCheck: async (s, tool, args) => {
      const r = checkOut.parse(await call('POST', `${base(s)}/tool-check`, { tool, args }));
      return { decision: r.decision, risk: r.risk, ruleId: r.rule_id, reason: r.reason, args: r.args };
    },
    output: async (s, text) => outputOut.parse(await call('POST', `${base(s)}/output`, { text })),
    remove: async (s) => void (await call('DELETE', base(s))),
  };
}

/** null when no key is set, so the caller can tell the presenter instead of failing on the first request. */
export const bithawkFromEnv = (): ShieldApi | null => (config.BITHAWK_API_KEY ? createBitHawk({ url: config.BITHAWK_URL, key: config.BITHAWK_API_KEY }) : null);
