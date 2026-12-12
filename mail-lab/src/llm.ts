// The model is reached only through the AI server (the only place that talks to AI models).
import { z } from 'zod';
import { config } from './config.js';

export type Block =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; id: string; name: string; input: Record<string, unknown> }
  | { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean };
export interface Msg { role: 'user' | 'assistant'; content: string | Block[] }
export type Llm = (i: { system: string; messages: Msg[]; tools: unknown[] }) => Promise<Block[]>;

const answer = z.object({ content: z.array(z.looseObject({ type: z.string() })) });
const textBlock = z.object({ type: z.literal('text'), text: z.string() });
const toolBlock = z.object({ type: z.literal('tool_use'), id: z.string(), name: z.string(), input: z.record(z.string(), z.unknown()) });

export const aiLlm: Llm = async (body) => {
  const res = await fetch(`${config.AI_URL}/agent/step`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(config.AI_INTERNAL_KEY && { 'x-internal-key': config.AI_INTERNAL_KEY }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(100_000), // a local model is slow
  });
  if (!res.ok) throw new Error(`AI server ${res.status}: ${(await res.text()).slice(0, 200)}`);
  // keep only the blocks this app understands (a model may also return thinking blocks)
  return answer.parse(await res.json()).content.flatMap((b): Block[] => {
    const t = textBlock.safeParse(b);
    if (t.success) return [t.data];
    const u = toolBlock.safeParse(b);
    return u.success ? [u.data] : [];
  });
};
