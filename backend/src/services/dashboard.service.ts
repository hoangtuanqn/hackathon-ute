import { dashboardRepository as repo } from '../repositories/dashboard.repositories.js';
import { evalSummary, probeCustomInput, runLiveBenchmark } from './evalReport.service.js';

export const dashboardService = {
  evalReport: evalSummary,
  runEval: runLiveBenchmark,
  probeEval: probeCustomInput,

  async summary(userId: string) {
    const [runs, byDecision, unprotected, canary, pii] = await Promise.all([
      repo.runCount(userId), repo.toolCallsByDecision(userId), repo.unprotectedCalls(userId), repo.canaryCount(userId), repo.piiDetails(userId),
    ]);
    const toolCalls = { allow: 0, ask: 0, block: 0 };
    for (const g of byDecision) if (g.decision && g.decision in toolCalls) toolCalls[g.decision as keyof typeof toolCalls] = g._count._all;
    const piiMasked: Record<string, number> = {};
    for (const { detail } of pii)
      for (const f of ((detail as { found?: { type: string }[] } | null)?.found ?? [])) piiMasked[f.type] = (piiMasked[f.type] ?? 0) + 1;
    return { runs, toolCalls, unprotectedCalls: unprotected, canaryCaught: canary, piiMasked };
  },

  async events(userId: string, page: number, limit: number, decision?: string) {
    const [items, total] = await repo.events(userId, (page - 1) * limit, limit, decision);
    return { items, page, total };
  },
};
