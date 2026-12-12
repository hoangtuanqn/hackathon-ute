import { env } from '../configs/env.js';
import type { Block } from './playground/agent.service.js';

// Cửa duy nhất để backend gọi AI server (Python).
async function callAI<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${env.AI_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(env.AI_INTERNAL_KEY && { 'x-internal-key': env.AI_INTERNAL_KEY }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) throw new Error(`AI server ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

export const aiService = {
  chat: (message: string) => callAI<{ reply: string }>('/chat', { message }),
  agentStep: (i: { system: string; messages: unknown[]; tools: unknown[] }) => callAI<{ content: Block[] }>('/agent/step', i),
};
