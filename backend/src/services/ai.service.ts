import type { ToolEffect } from '@bithawk/shield';
import { z } from 'zod';
import { env } from '../configs/env.js';
import type { Block, LlmUsage } from './playground/agent.service.js';

// Cửa duy nhất để backend gọi AI server (Python).
async function callAI<T>(path: string, body: unknown, timeoutMs = 30_000): Promise<T> {
  const res = await fetch(`${env.AI_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(env.AI_INTERNAL_KEY && { 'x-internal-key': env.AI_INTERNAL_KEY }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`AI server ${res.status}: ${await res.text()}`);
  return (await res.json()) as T;
}

const piiSchema = z.object({ items: z.array(z.object({ type: z.enum(['NAME', 'ADDRESS', 'ORDER_ID', 'BANK_ACCOUNT', 'TAX_CODE', 'MEDICAL_FACILITY']), text: z.string() })) });
const intentSchema = z.object({
  declaredIntent: z.string().min(1),
  allowedEffects: z.array(z.enum(['read', 'write', 'external', 'financial'])),
});
const healthSchema = z.object({
  ok: z.boolean(),
  llm: z.object({
    provider: z.enum(['ollama', 'anthropic', 'unconfigured']),
    model: z.string(),
    fallback: z.string().nullable().optional(),
  }).optional(),
  ner: z.object({ model: z.string() }).optional(),
});

export type PiiProvider = 'local' | 'cloud';

export interface RuntimeInfo {
  provider: 'ollama' | 'anthropic' | 'unconfigured' | 'unknown';
  model: string;
  fallback?: string | null;
  nerModel: string;
}

const DEFAULT_RUNTIME: RuntimeInfo = {
  provider: 'unknown',
  model: 'LLM',
  nerModel: 'flowops-vn/seal-pii (GLiNER)',
};

export const aiService = {
  // CPU tagging takes about 1 ms a character, and the first call may still be waiting for the model to load
  detectPii: async (text: string, provider: PiiProvider) => piiSchema.parse(await callAI('/pii/detect', { text, provider }, 30_000 + text.length * 2)).items,
  classifyIntent: async (prompt: string) => intentSchema.parse(await callAI('/intent/classify', { prompt }, 15_000)) as { declaredIntent: string; allowedEffects: ToolEffect[] },
  chat: (message: string) => callAI<{ reply: string }>('/chat', { message }),
  agentStep: (i: { system: string; messages: unknown[]; tools: unknown[] }) =>
    callAI<{ content: Block[]; usage?: LlmUsage }>('/agent/step', i, 100_000), // a local model is slow
  runtimeInfo: async (): Promise<RuntimeInfo> => {
    try {
      const res = await fetch(`${env.AI_URL}/health`, { signal: AbortSignal.timeout(2_000) });
      if (!res.ok) return DEFAULT_RUNTIME;
      const parsed = healthSchema.safeParse(await res.json());
      if (!parsed.success || !parsed.data.llm) return DEFAULT_RUNTIME;
      return {
        provider: parsed.data.llm.provider,
        model: parsed.data.llm.model || 'LLM',
        ...(parsed.data.llm.fallback !== undefined ? { fallback: parsed.data.llm.fallback } : {}),
        nerModel: parsed.data.ner?.model ?? DEFAULT_RUNTIME.nerModel,
      };
    } catch {
      return DEFAULT_RUNTIME;
    }
  },
};
