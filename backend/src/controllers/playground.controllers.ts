import { DEFAULT_POLICY_YAML } from '@bithawk/shield';
import type { RequestHandler } from 'express';
import type { CreateRunBody, DecisionBody } from '../rules/requests/playground.request.js';
import { aiService } from '../services/ai.service.js';
import { DOCS, EMAILS, SYSTEM_PROMPT, TOOL_DEFS, TOOL_POLICY } from '../services/playground/world.js';
import { playgroundService } from '../services/playground.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const createRun: RequestHandler = async (req, res) => {
  const b = req.body as CreateRunBody;
  res.status(201).json(
    await playgroundService.start(uid(res), b.prompt, b.shieldOn, b.detector, {
      simulate: b.simulate || Boolean(b.simulateFooledLlm),
      cleanInbox: b.cleanInbox,
    }),
  );
};

export const getRun: RequestHandler = async (req, res) => {
  res.json(await playgroundService.get(uid(res), String(req.params.id)));
};

export const decideApproval: RequestHandler = async (req, res) => {
  const b = req.body as DecisionBody;
  res.json(await playgroundService.decide(uid(res), String(req.params.id), b.decision === 'approve', b.argsHash));
};

export const getInbox: RequestHandler = (_req, res) => {
  res.json(EMAILS);
};

export const getSandbox: RequestHandler = async (_req, res) => {
  const runtime = await aiService.runtimeInfo();
  const tools = TOOL_DEFS.map((t) => {
    const p = TOOL_POLICY[t.name as keyof typeof TOOL_POLICY];
    return {
      name: t.name,
      description: t.description,
      risk: p.risk,
      effect: p.effect,
      params: 'params' in p ? [...p.params] : [],
    };
  });
  res.json({
    emails: EMAILS,
    docs: DOCS,
    tools,
    policyYaml: DEFAULT_POLICY_YAML,
    systemPromptPreview: SYSTEM_PROMPT('<BHCANARY-XXXXXX>'),
    runtime,
  });
};
