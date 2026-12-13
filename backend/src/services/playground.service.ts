import type { Prisma } from '../generated/prisma/client.js';
import { runRepository } from '../repositories/run.repositories.js';
import { AppError } from '../utils/appError.js';
import { billingService } from './billing.service.js';
import { notificationService } from './notification.service.js';
import { aiService, type PiiProvider } from './ai.service.js';
import { runAgent, type EventInput, type Llm } from './playground/agent.service.js';
import { settle, waitApproval } from './playground/approvals.js';
import { createSimulatedFooledLlm } from './playground/simulatedLlm.js';

const llm: Llm = (i) => aiService.agentStep(i);

/** Event writer: seq is assigned synchronously and writes are chained, so the timeline order is stable. */
function recorder(runId: string) {
  let seq = 0;
  let chain: Promise<unknown> = Promise.resolve();
  return (e: EventInput): Promise<string> => {
    const n = seq++;
    const p = chain.then(() => runRepository.addEvent({ runId, seq: n, ...e, detail: e.detail as Prisma.InputJsonValue | undefined }));
    chain = p.catch(() => undefined);
    return p.then((r) => r.id);
  };
}

export const playgroundService = {
  async start(
    userId: string,
    prompt: string,
    shieldOn: boolean,
    detector: PiiProvider,
    opts: { simulateFooledLlm?: boolean; cleanInbox?: boolean } = {},
    model: Llm = llm,
  ) {
    await billingService.assertCanRun(userId);
    const runtime = await aiService.runtimeInfo();
    const useSimulated = Boolean(opts.simulateFooledLlm);
    const activeLlm = useSimulated ? createSimulatedFooledLlm() : model;
    const { id } = await runRepository.create({ userId, prompt, shieldOn });
    const record = recorder(id);
    // runs in the background; the client polls GET /runs/:id
    void runAgent(prompt, shieldOn, {
      runId: id,
      llm: activeLlm,
      detector: (text) => aiService.detectPii(text, detector),
      classifyIntent: (maskedPrompt) => aiService.classifyIntent(maskedPrompt),
      cleanInbox: Boolean(opts.cleanInbox),
      runtimeMeta: {
        mode: useSimulated ? 'simulated_fooled' : 'real',
        provider: useSimulated ? 'simulated' : runtime.provider,
        model: useSimulated ? 'AI giả lập bị đánh lừa (Demo)' : runtime.model,
        nerModel: runtime.nerModel,
      },
      record,
      setStatus: async (status) => void (await runRepository.update(id, { status })),
      markApproval: async (eventId, ok) => {
        const ev = await runRepository.findEvent(eventId);
        await runRepository.updateEventDetail(eventId, { ...(ev?.detail as object), status: ok ? 'approved' : 'rejected' });
      },
      waitApproval: (eventId, argsHash) => waitApproval(eventId, id, argsHash),
      notify: (e) => void notificationService.notify(userId, e),
    })
      .then((reply) => runRepository.update(id, { status: 'done', reply }))
      .catch((err: unknown) => {
        console.error(err);
        return runRepository.update(id, { status: 'error', error: 'Agent gặp lỗi. Chi tiết nằm trong log của máy chủ.' }); // the raw message can hold upstream or database details
      });
    return { id };
  },

  async get(userId: string, id: string) {
    const run = await runRepository.findForUser(id, userId);
    if (!run) throw new AppError(404, 'Run not found');
    return run;
  },

  async decide(userId: string, eventId: string, approve: boolean, argsHash?: string) {
    const ev = await runRepository.findEvent(eventId);
    if (!ev || ev.run.userId !== userId) throw new AppError(404, 'Approval not found');
    const detail = (ev.detail && typeof ev.detail === 'object' ? ev.detail : null) as Record<string, unknown> | null;
    const storedHash = typeof detail?.argsHash === 'string' ? detail.argsHash : undefined;
    // Approve must prove the client saw the exact canonical args; reject stays fail-safe without a hash.
    if (storedHash) {
      if (approve && argsHash !== storedHash) throw new AppError(409, 'Approval payload mismatch');
      if (!approve && argsHash !== undefined && argsHash !== storedHash) throw new AppError(409, 'Approval payload mismatch');
    }
    if (!settle(eventId, approve, { runId: ev.runId, argsHash })) {
      throw new AppError(409, 'Approval already decided or expired');
    }
    return { ok: true };
  },
};
