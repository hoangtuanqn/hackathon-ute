import { Router } from 'express';
import { evalReport, events, summary } from '../controllers/dashboard.controllers.js';
import { eventsQuery } from '../rules/requests/dashboard.request.js';
import { validate } from '../utils/validation.js';

export const dashboardRouter = Router();
dashboardRouter.get('/summary', summary);
dashboardRouter.get('/eval', evalReport);
dashboardRouter.get('/events', validate(eventsQuery, 'query'), events);
