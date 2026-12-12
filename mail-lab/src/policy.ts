import { parse } from 'yaml';
import { z } from 'zod';
import type { ToolsConfig } from './types.js';

const risk = z.enum(['low', 'medium', 'high']);
const names = z.array(z.string().min(1).max(200)).max(50);
const entry = z.union([risk.transform((r) => ({ risk: r })), z.strictObject({ risk, params: names.optional(), allowed: names.optional() })]);
const tools = z.record(z.string().regex(/^[\w.-]{1,64}$/), entry).refine((t) => Object.keys(t).length > 0 && Object.keys(t).length <= 50, 'Cần từ 1 đến 50 tool');

/** Keys of a BitHawk policy file that the public API does not take: only `tools` is sent when a session is created. */
const IGNORED = ['mode', 'default', 'maxCalls', 'allowlist', 'rules'];

/**
 * Turns the policy YAML from BitHawk's "Quét rủi ro agent" page into the `tools` object of a Shield session.
 * Throws an Error with a message fit to show the user.
 */
export function toolsFromPolicyYaml(text: string): { tools: ToolsConfig; ignored: string[] } {
  let raw: unknown;
  try {
    raw = parse(text);
  } catch {
    throw new Error('Không đọc được YAML. Hãy dán nguyên nội dung policy từ trang Quét rủi ro.');
  }
  if (!raw || typeof raw !== 'object' || !('tools' in raw)) throw new Error('Policy phải có mục "tools".');
  const r = tools.safeParse((raw as { tools: unknown }).tools);
  if (!r.success) throw new Error(`Mục "tools" không hợp lệ: ${r.error.issues[0]?.message ?? 'sai định dạng'}.`);
  return { tools: r.data, ignored: IGNORED.filter((k) => k in raw) };
}
