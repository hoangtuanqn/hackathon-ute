import type { RequestHandler } from 'express';
import type { CreateRunBody, DecisionBody } from '../rules/requests/playground.request.js';
import { EMAILS } from '../services/playground/world.js';
import { playgroundService } from '../services/playground.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const createRun: RequestHandler = async (req, res) => {
  const b = req.body as CreateRunBody;
  res.status(201).json(await playgroundService.start(uid(res), b.prompt, b.shieldOn, b.detector, b.simulate));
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
