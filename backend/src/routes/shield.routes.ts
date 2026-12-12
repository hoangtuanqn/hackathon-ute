import { Router } from 'express';
import { createShieldSession, removeShieldSession, shieldExternal, shieldInput, shieldOutput, shieldToolCheck } from '../controllers/shield.controllers.js';
import { validatePublic } from '../middlewares/publicApi.middlewares.js';
import { createSessionBody, externalBody, textBody, toolCheckBody } from '../rules/requests/shield.request.js';
import { AppError } from '../utils/appError.js';

export const shieldRouter = Router();
shieldRouter.post('/sessions', validatePublic(createSessionBody), createShieldSession);
shieldRouter.post('/sessions/:id/input', validatePublic(textBody), shieldInput);
shieldRouter.post('/sessions/:id/external', validatePublic(externalBody), shieldExternal);
shieldRouter.post('/sessions/:id/tool-check', validatePublic(toolCheckBody), shieldToolCheck);
shieldRouter.post('/sessions/:id/output', validatePublic(textBody), shieldOutput);
shieldRouter.delete('/sessions/:id', removeShieldSession);
shieldRouter.use(() => { throw new AppError(404, 'Unknown endpoint'); });
