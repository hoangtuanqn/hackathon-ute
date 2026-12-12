import { Router } from 'express';
import { riskCheck } from '../controllers/risk.controllers.js';
import { riskCheckBody } from '../rules/requests/risk.request.js';
import { validate } from '../utils/validation.js';

export const riskRouter = Router();
riskRouter.post('/', validate(riskCheckBody), riskCheck);
