import { Router } from 'express';
import { createGuardApi, guardDemo, guardLogs, guardProxy, guardTry, listGuardApis, removeGuardApi, updateGuardRoutes } from '../controllers/guard.controllers.js';
import { requireAuth } from '../middlewares/auth.middlewares.js';
import { publicGate } from '../middlewares/publicGate.js';
import { guardLimiter } from '../middlewares/rateLimit.middlewares.js';
import { createGuardApiBody, updateRoutesBody } from '../rules/requests/guard.request.js';
import { validate } from '../utils/validation.js';

export const guardRouter = Router();
// the proxy is called by the customer's app: x-api-key, not our session cookie. Input is checked against the route's own schema.
guardRouter.use('/proxy/:id', publicGate, guardProxy);
guardRouter.use(requireAuth);
guardRouter.use('/apis/:id/try', guardLimiter, guardTry);
guardRouter.get('/demo', guardDemo);
guardRouter.get('/apis', listGuardApis);
guardRouter.post('/apis', validate(createGuardApiBody), createGuardApi);
guardRouter.put('/apis/:id/routes', validate(updateRoutesBody), updateGuardRoutes);
guardRouter.delete('/apis/:id', removeGuardApi);
guardRouter.get('/apis/:id/logs', guardLogs);
