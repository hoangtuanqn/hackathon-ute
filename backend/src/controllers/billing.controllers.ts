import type { RequestHandler } from 'express';
import type { ChangePlanBody, TopupBody } from '../rules/requests/billing.request.js';
import { billingService } from '../services/billing.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const overview: RequestHandler = async (_req, res) => { res.json(await billingService.overview(uid(res))); };
export const topup: RequestHandler = async (req, res) => { res.json(await billingService.topup(uid(res), (req.body as TopupBody).amountCents)); };
export const changePlan: RequestHandler = async (req, res) => { res.json(await billingService.changePlan(uid(res), (req.body as ChangePlanBody).plan)); };
