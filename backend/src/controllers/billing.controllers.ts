import type { RequestHandler } from 'express';
import type { CreateInvoiceBody } from '../rules/requests/billing.request.js';
import { billingService } from '../services/billing.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const overview: RequestHandler = async (_req, res) => { res.json(await billingService.overview(uid(res))); };
export const createInvoice: RequestHandler = async (req, res) => { res.status(201).json(await billingService.createInvoice(uid(res), (req.body as CreateInvoiceBody).plan)); };
export const invoice: RequestHandler = async (req, res) => { res.json(await billingService.invoice(uid(res), String(req.params.id))); };
export const downgrade: RequestHandler = async (_req, res) => { res.json(await billingService.downgrade(uid(res))); };
