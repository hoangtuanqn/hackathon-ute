import type { RequestHandler } from 'express';
import type { PrefsBody } from '../rules/requests/notification.request.js';
import { notificationService as svc } from '../services/notification.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const status: RequestHandler = async (_req, res) => { res.json(await svc.status(uid(res))); };
export const updatePrefs: RequestHandler = async (req, res) => { res.json(await svc.updatePrefs(uid(res), req.body as PrefsBody)); };
export const linkCode: RequestHandler = async (_req, res) => { res.status(201).json(await svc.createLinkCode(uid(res))); };
export const unlink: RequestHandler = async (_req, res) => { res.json(await svc.unlink(uid(res))); };
export const test: RequestHandler = async (_req, res) => { res.json(await svc.sendTest(uid(res))); };
