import type { RequestHandler } from 'express';
import type { CreateApiKeyBody, UpdateApiKeyBody } from '../rules/requests/apiKey.request.js';
import { apiKeyService } from '../services/apiKey.service.js';

const uid = (res: Parameters<RequestHandler>[1]) => res.locals.userId as string;

export const listApiKeys: RequestHandler = async (_req, res) => { res.json(await apiKeyService.overview(uid(res))); };
export const apiKeyStats: RequestHandler = async (_req, res) => { res.json(await apiKeyService.stats(uid(res))); };
export const createApiKey: RequestHandler = async (req, res) => { res.status(201).json(await apiKeyService.create(uid(res), req.body as CreateApiKeyBody)); };
export const updateApiKey: RequestHandler = async (req, res) => { res.json(await apiKeyService.setStatus(uid(res), String(req.params.id), (req.body as UpdateApiKeyBody).status)); };
export const removeApiKey: RequestHandler = async (req, res) => { res.json(await apiKeyService.remove(uid(res), String(req.params.id))); };
