import type { Prisma } from '../generated/prisma/client.js';
import prisma from '../configs/prisma.js';

export const runRepository = {
  create: (d: { userId: string; prompt: string; shieldOn: boolean }) => prisma.run.create({ data: d, select: { id: true } }),
  update: (id: string, data: { status?: string; reply?: string; error?: string }) => prisma.run.update({ where: { id }, data, select: { id: true } }),
  addEvent: (d: { runId: string; seq: number; type: string; tool?: string; risk?: string; decision?: string; ruleId?: string; detail?: Prisma.InputJsonValue }) =>
    prisma.auditEvent.create({ data: d, select: { id: true } }),
  updateEventDetail: (id: string, detail: Prisma.InputJsonValue) => prisma.auditEvent.update({ where: { id }, data: { detail }, select: { id: true } }),
  findEvent: (id: string) => prisma.auditEvent.findUnique({ where: { id }, select: { id: true, runId: true, detail: true, run: { select: { userId: true } } } }),
  findForUser: (id: string, userId: string) =>
    prisma.run.findFirst({
      where: { id, userId },
      select: {
        id: true, shieldOn: true, prompt: true, status: true, reply: true, error: true, createdAt: true,
        events: { orderBy: { seq: 'asc' }, take: 200, select: { id: true, seq: true, type: true, tool: true, risk: true, decision: true, ruleId: true, detail: true, createdAt: true } },
      },
    }),
};
