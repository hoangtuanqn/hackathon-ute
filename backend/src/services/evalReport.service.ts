import { readFile } from 'node:fs/promises';
import { probeShieldInput, runShieldBenchmark, type BenchmarkReport, type ProbeResult } from '@bithawk/shield';
import type { ProbeBody } from '../rules/requests/dashboard.request.js';
import { aiService } from './ai.service.js';

// shortcut: reads the SDK's eval report straight from the repo checkout; serve it from storage if the backend is deployed apart from the repo
const FILE = new URL('../../../packages/shield/eval/report.json', import.meta.url);

export interface EvalSummary {
  generatedAt: string;
  scope: string;
  pii: { samples: number; negatives: number; negativesFlagged: number };
  firewall: { attacks: number; asrOff: number; asrOn: number | null; benign: number; falseBlockRate: number | null; falseAskRate: number | null };
  outputGuard?: { cases: number; attacks: number; blocked: number; falsePositives: number };
  owasp?: Record<string, { attacks: number; blocked: number; asrOn: number | null }>;
  latencyMs: { protectInput_1KB: { p50: number; p95: number } };
}

let latestLive: BenchmarkReport | null = null;

export async function evalSummary(): Promise<EvalSummary | null> {
  if (latestLive) {
    const { cases: _cases, durationMs: _durationMs, ...summary } = latestLive;
    return summary;
  }
  try {
    return JSON.parse(await readFile(FILE, 'utf8')) as EvalSummary;
  } catch {
    return null; // not generated yet: run `npm run eval` in packages/shield
  }
}

export async function runLiveBenchmark(): Promise<BenchmarkReport> {
  const report = await runShieldBenchmark({ latencyRuns: 250 });
  latestLive = report;
  return report;
}

export async function probeCustomInput(input: ProbeBody): Promise<ProbeResult> {
  return probeShieldInput(
    {
      text: input.text,
      ...(input.untrusted !== undefined ? { untrusted: input.untrusted } : {}),
      ...(input.tool !== undefined ? { tool: input.tool } : {}),
      ...(input.toolArgs !== undefined ? { toolArgs: input.toolArgs } : {}),
    },
    input.useNer ? (text) => aiService.detectPii(text, 'local') : undefined,
  );
}
