import prisma from '../configs/prisma.js';

const mine = (userId: string) => ({ run: { userId } });
const SHOWN = ['intent', 'warning', 'tool_call', 'pii', 'canary', 'approval', 'output_guard', 'circuit_breaker'];

export const dashboardRepository = {
  runCount: (userId: string) => prisma.run.count({ where: { userId } }),
  toolCallsByDecision: (userId: string) =>
    prisma.auditEvent.groupBy({ by: ['decision'], where: { ...mine(userId), type: 'tool_call', ruleId: { not: 'shield-off' } }, _count: { _all: true } }),
  unprotectedCalls: (userId: string) => prisma.auditEvent.count({ where: { ...mine(userId), type: 'tool_call', ruleId: 'shield-off' } }),
  canaryCount: (userId: string) => prisma.auditEvent.count({ where: { ...mine(userId), type: 'canary' } }),
  // shortcut: aggregates the latest 1000 pii events in memory; switch to a counter table if volume grows
  piiDetails: (userId: string) => prisma.auditEvent.findMany({ where: { ...mine(userId), type: 'pii' }, orderBy: { createdAt: 'desc' }, take: 1000, select: { detail: true } }),
  events: (userId: string, skip: number, take: number, decision?: string) => {
    const where = {
      ...mine(userId),
      type: { in: SHOWN },
      ...(decision ? { decision } : {}),
      ...(decision === 'allow' ? { NOT: { ruleId: 'shield-off' } } : {}),
    };
    return prisma.$transaction([
      prisma.auditEvent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { seq: 'desc' }],
        skip,
        take,
        select: {
          id: true,
          runId: true,
          type: true,
          tool: true,
          risk: true,
          decision: true,
          ruleId: true,
          detail: true,
          createdAt: true,
          run: { select: { prompt: true, shieldOn: true } },
        },
      }),
      prisma.auditEvent.count({ where }),
    ]);
  },
};
