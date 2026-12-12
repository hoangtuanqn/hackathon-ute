import type { RequestHandler } from 'express';
import type { CreateGuardApiBody, UpdateRoutesBody } from '../rules/requests/guard.request.js';
import { DEMO_BASE_URL } from '../services/guard/upstream.js';
import { guardService } from '../services/guard.service.js';
import { demoShop } from '../services/demoShop.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const createGuardApi: RequestHandler = async (req, res) => {
  res.status(201).json(await guardService.create(uid(res), req.body as CreateGuardApiBody));
};
export const listGuardApis: RequestHandler = async (_req, res) => {
  res.json(await guardService.list(uid(res)));
};
export const updateGuardRoutes: RequestHandler = async (req, res) => {
  res.json(await guardService.updateRoutes(uid(res), String(req.params.id), (req.body as UpdateRoutesBody).routes));
};
export const removeGuardApi: RequestHandler = async (req, res) => {
  res.json(await guardService.remove(uid(res), String(req.params.id)));
};
export const guardLogs: RequestHandler = async (req, res) => {
  res.json(await guardService.logs(uid(res), String(req.params.id)));
};
export const guardDemo: RequestHandler = (_req, res) => {
  res.json({ baseUrl: DEMO_BASE_URL, ...demoShop.kit() });
};

export const guardProxy: RequestHandler = async (req, res) => {
  const result = await guardService.proxy(req.get('x-guard-key') ?? '', {
    method: req.method,
    path: req.path,
    hasQuery: req.originalUrl.includes('?'),
    authorization: req.get('authorization'),
    body: req.body as unknown,
  });
  res.status(result.status).json(result.body);
};
