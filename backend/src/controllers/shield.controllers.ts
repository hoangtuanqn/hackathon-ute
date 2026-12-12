import type { Request, RequestHandler, Response } from 'express';
import type { CreateSessionBody, ExternalBody, TextBody, ToolCheckBody } from '../rules/requests/shield.request.js';
import { shieldSessions } from '../services/shieldSession.service.js';

const uid = (res: Response) => res.locals.userId as string;
const open = (req: Request, res: Response, chars = 0) => {
  const sessionId = String(req.params.id);
  return { shield: shieldSessions.get(uid(res), sessionId, chars), ctx: { sessionId } };
};

export const createShieldSession: RequestHandler = (req, res) => {
  const { tools, generalize } = req.body as CreateSessionBody;
  const { id, expiresAt } = shieldSessions.create(uid(res), tools, { generalize });
  res.status(201).json({ id, expires_at: expiresAt.toISOString() });
};

export const shieldInput: RequestHandler = async (req, res) => {
  const b = req.body as TextBody;
  const { shield, ctx } = open(req, res, b.text.length);
  const { text, findings } = await shield.protectInput(b.text, ctx);
  res.json({ text, findings });
};

export const shieldExternal: RequestHandler = async (req, res) => {
  const b = req.body as ExternalBody;
  const { shield, ctx } = open(req, res, b.content.length);
  const { text, findings } = await shield.protectExternal(b.source, b.content, ctx);
  res.json({ text, findings });
};

export const shieldToolCheck: RequestHandler = (req, res) => {
  const { shield, ctx } = open(req, res);
  const b = req.body as ToolCheckBody;
  // provenance is compared on real values, so tokens are restored first
  const args = shield.restoreArgs(b.args, ctx);
  const d = shield.evaluate(b.tool, args, ctx);
  res.locals.blocked = d.action === 'block';
  res.json({ decision: d.action, risk: d.risk, rule_id: d.ruleId, reason: shield.redact(d.reason), args: d.action === 'block' ? null : args });
};

export const shieldOutput: RequestHandler = async (req, res) => {
  const { shield, ctx } = open(req, res);
  const { text, blocked, findings } = await shield.protectOutput((req.body as TextBody).text, ctx);
  res.locals.blocked = blocked;
  res.json({ text, blocked, findings });
};

export const removeShieldSession: RequestHandler = (req, res) => {
  shieldSessions.remove(uid(res), String(req.params.id));
  res.status(204).end();
};
