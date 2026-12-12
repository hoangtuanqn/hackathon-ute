import { readFile } from 'node:fs/promises';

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

export async function evalSummary(): Promise<EvalSummary | null> {
  try {
    return JSON.parse(await readFile(FILE, 'utf8')) as EvalSummary;
  } catch {
    return null; // not generated yet: run `npm run eval` in packages/shield
  }
}
