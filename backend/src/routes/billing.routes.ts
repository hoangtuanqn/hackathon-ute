import { Router } from 'express';
import { changePlan, overview, topup } from '../controllers/billing.controllers.js';
import { changePlanBody, topupBody } from '../rules/requests/billing.request.js';
import { validate } from '../utils/validation.js';

export const billingRouter = Router();
billingRouter.get('/', overview);
billingRouter.post('/topup', validate(topupBody), topup);
billingRouter.post('/plan', validate(changePlanBody), changePlan);
