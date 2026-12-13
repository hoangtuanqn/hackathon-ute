import type { RequestHandler } from 'express';
import type { EventsQuery, ProbeBody } from '../rules/requests/dashboard.request.js';
import { dashboardService } from '../services/dashboard.service.js';

export const summary: RequestHandler = async (_req, res) => {
  res.json(await dashboardService.summary(res.locals.userId as string));
};

export const evalReport: RequestHandler = async (_req, res) => {
  res.json({ report: await dashboardService.evalReport() });
};

export const runEval: RequestHandler = async (_req, res) => {
  res.json({ report: await dashboardService.runEval() });
};

export const probeEval: RequestHandler = async (req, res) => {
  res.json({ result: await dashboardService.probeEval(req.body as ProbeBody) });
};

export const events: RequestHandler = async (_req, res) => {
  const { page, limit, decision } = res.locals.query as EventsQuery;
  res.json(await dashboardService.events(res.locals.userId as string, page, limit, decision));
};
