import type { Request, RequestHandler, Response } from 'express';
import type { CreateGuardApiBody, UpdateRoutesBody } from '../rules/requests/guard.request.js';
import { publicError } from '../middlewares/publicApi.middlewares.js';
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

const runProxy = (req: Request, res: Response) =>
  guardService.proxy(uid(res), String(req.params.id), {
    method: req.method,
    path: req.path,
    hasQuery: req.originalUrl.includes('?'),
    authorization: req.get('authorization'),
    body: req.body as unknown,
  });

// rules where the guard stopped a request, as opposed to the customer's API or setup failing
const BLOCKED = new Set(['unknown-route', 'unknown-field', 'invalid-input', 'bad-token', 'bola']);

/** The public proxy: a refusal by the guard takes the public error shape. */
export const guardProxy: RequestHandler = async (req, res) => {
  const { status, rule, body } = await runProxy(req, res);
  res.locals.blocked = BLOCKED.has(rule);
  if (rule === 'allow' || rule === 'masked') return void res.status(status).json(body);
  const { message, details } = (body as { error: { message: string; details: unknown } }).error;
  res.status(status).json(publicError(status, message, String(res.locals.requestId), details));
};

/** The same checks from the web page, signed in with the session cookie. */
export const guardTry: RequestHandler = async (req, res) => {
  const { status, body } = await runProxy(req, res);
  res.status(status).json(body);
};
