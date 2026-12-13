import { Router } from 'express';
import { evalReport, events, probeEval, runEval, summary } from '../controllers/dashboard.controllers.js';
import { eventsQuery, probeBody } from '../rules/requests/dashboard.request.js';
import { validate } from '../utils/validation.js';

export const dashboardRouter = Router();
dashboardRouter.get('/summary', summary);
dashboardRouter.get('/eval', evalReport);
dashboardRouter.post('/eval/run', runEval);
dashboardRouter.post('/eval/probe', validate(probeBody), probeEval);
dashboardRouter.get('/events', validate(eventsQuery, 'query'), events);
