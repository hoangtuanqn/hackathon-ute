import { Router } from 'express';
import { createRun, decideApproval, getInbox, getRun, getSandbox } from '../controllers/playground.controllers.js';
import { createRunBody, decisionBody } from '../rules/requests/playground.request.js';
import { runLimiter } from '../middlewares/rateLimit.middlewares.js';
import { validate } from '../utils/validation.js';

export const playgroundRouter = Router();
playgroundRouter.get('/inbox', getInbox);
playgroundRouter.get('/sandbox', getSandbox);
playgroundRouter.post('/runs', runLimiter, validate(createRunBody), createRun);
playgroundRouter.get('/runs/:id', getRun);
playgroundRouter.post('/approvals/:id', validate(decisionBody), decideApproval);
