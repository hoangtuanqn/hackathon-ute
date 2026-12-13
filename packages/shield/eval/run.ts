import { writeFileSync } from 'node:fs';
import { runShieldBenchmark } from '../src/benchmark.js';

const full = await runShieldBenchmark({ latencyRuns: 700 });
const { cases: _cases, durationMs: _durationMs, ...summary } = full;
writeFileSync(new URL('./report.json', import.meta.url), `${JSON.stringify(summary, null, 2)}\n`);
console.log(JSON.stringify(summary, null, 2));
