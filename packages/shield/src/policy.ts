import { parse } from 'yaml';
import { z } from 'zod';
import type { ToolEffect } from './intent.js';

export type { ToolEffect };
export type Risk = 'low' | 'medium' | 'high';
export type Action = 'allow' | 'ask' | 'block';
export type Origin = 'user' | 'unknown' | 'untrusted';

const risk = z.enum(['low', 'medium', 'high']);
const action = z.enum(['allow', 'ask', 'block']);
const origin = z.enum(['user', 'unknown', 'untrusted']);
const effect = z.enum(['read', 'write', 'external', 'financial']);
const oneOrMany = <T extends z.ZodType>(t: T) => z.union([t, z.array(t)]).transform((v) => (Array.isArray(v) ? v : [v]) as z.infer<T>[]);

const ruleSchema = z.strictObject({
  id: z.string().min(1),
  tool: oneOrMany(z.string()).optional(),
  risk: oneOrMany(risk).optional(),
  effect: oneOrMany(effect).optional(),
  /** matches the WORST origin among the tool call's parameters */
  origin: oneOrMany(origin).optional(),
  toolChaining: z.boolean().optional(),
  intentDrift: z.boolean().optional(),
  sensitivePayload: z.boolean().optional(),
  action,
});

const policySchema = z.strictObject({
  /** monitor: decisions are logged but never enforced. Use it to see what Shield would block before turning it on. */
  mode: z.enum(['enforce', 'monitor']).default('enforce'),
  default: action.default('ask'),
  /** tool name -> risk tier, or { risk, params, allowed, effect } to check only the named top-level arguments; `allowed` lists the only domains or exact values those arguments may be. Unlisted tools are high risk (fail-safe). */
  tools: z.record(
    z.string(),
    z.union([
      risk,
      z.strictObject({
        risk,
        params: z.array(z.string()).optional(),
        allowed: z.array(z.string()).optional(),
        effect: effect.optional(),
      }),
    ]),
  ).default({}),
  /** domains ("@company.com") or exact values that count as trusted when a parameter is one of them */
  allowlist: z.array(z.string()).default([]),
  /** closed domain allowlist for outbound links/embeds when configured (empty = allow normal links, block embeds/subdomain exfil) */
  allowedOutputDomains: z.array(z.string()).default([]),
  /** after this many tool calls in one session, calls that would be allowed need approval instead (loop and slow-leak brake) */
  maxCalls: z.number().int().positive().optional(),
  rules: z.array(ruleSchema).default([]),
});

export type Rule = z.infer<typeof ruleSchema>;
export type Policy = z.infer<typeof policySchema>;

export const DEFAULT_POLICY_YAML = `# bithawk.policy.yaml
default: ask
rules:
  - { id: low-risk-allow,        risk: low,    action: allow }
  - { id: lethal-trifecta-block, toolChaining: true, sensitivePayload: true, origin: untrusted, action: block }
  - { id: high-untrusted-block,  risk: high,   origin: untrusted, action: block }
  - { id: med-untrusted-ask,     risk: medium, origin: untrusted, action: ask }
  - { id: unknown-origin-ask,    origin: unknown, action: ask }
  - { id: sensitive-content,     sensitivePayload: true, action: ask }
  - { id: intent-drift,          intentDrift: true, action: ask }
  - { id: medium-user-allow,     risk: medium, origin: user, action: allow }
  - { id: high-user-ask,         risk: high,   origin: user, action: ask }
`;

/** Parse YAML text or validate an object. Throws with a readable message on a bad policy. */
export function loadPolicy(input: string | object = DEFAULT_POLICY_YAML): Policy {
  const raw = typeof input === 'string' ? parse(input) : input; // yaml's default schema is safe (no custom tags)
  const r = policySchema.safeParse(raw ?? {});
  // rules omitted -> built-in rules, so a policy that only lists `tools` still behaves sensibly
  if (r.success && !(raw && typeof raw === 'object' && 'rules' in raw)) r.data.rules = input === DEFAULT_POLICY_YAML ? [] : loadPolicy().rules;
  if (!r.success) throw new Error(`Invalid BitHawk policy: ${r.error.issues.map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`).join('; ')}`);
  return r.data;
}

type ToolEntry = Risk | { risk: Risk; params?: string[] | undefined; allowed?: string[] | undefined; effect?: ToolEffect | undefined };

export const riskOf = (p: Policy, tool: string): Risk => {
  const t: ToolEntry | undefined = p.tools[tool];
  return t === undefined ? 'high' : typeof t === 'string' ? t : t.risk;
};
export const allowedOf = (p: Policy, tool: string): string[] | undefined => {
  const t: ToolEntry | undefined = p.tools[tool];
  return typeof t === 'object' ? t.allowed : undefined;
};
export const paramsOf = (p: Policy, tool: string): string[] | undefined => {
  const t: ToolEntry | undefined = p.tools[tool];
  return typeof t === 'object' ? t.params : undefined;
};
export const effectOf = (p: Policy, tool: string): ToolEffect => {
  const t: ToolEntry | undefined = p.tools[tool];
  if (typeof t === 'object' && t.effect) return t.effect;
  const r = riskOf(p, tool);
  return r === 'low' ? 'read' : r === 'medium' ? 'external' : 'financial';
};

const RANK: Record<Origin, number> = { user: 0, unknown: 1, untrusted: 2 };
export const worstOrigin = (os: Origin[]): Origin => os.reduce<Origin>((a, o) => (RANK[o] > RANK[a] ? o : a), 'user');

export interface DecisionInput {
  tool: string;
  risk: Risk;
  effect: ToolEffect;
  worst: Origin;
  toolChaining: boolean;
  intentDrift: boolean;
  sensitivePayload: boolean;
}

/** First matching rule wins; otherwise the default. */
export function decide(p: Policy, i: DecisionInput): { action: Action; ruleId: string } {
  const hit = p.rules.find(
    (x) =>
      (!x.tool || x.tool.includes(i.tool)) &&
      (!x.risk || x.risk.includes(i.risk)) &&
      (!x.effect || x.effect.includes(i.effect)) &&
      (!x.origin || x.origin.includes(i.worst)) &&
      (x.toolChaining === undefined || x.toolChaining === i.toolChaining) &&
      (x.intentDrift === undefined || x.intentDrift === i.intentDrift) &&
      (x.sensitivePayload === undefined || x.sensitivePayload === i.sensitivePayload),
  );
  return hit ? { action: hit.action, ruleId: hit.id } : { action: p.default, ruleId: 'default' };
}
