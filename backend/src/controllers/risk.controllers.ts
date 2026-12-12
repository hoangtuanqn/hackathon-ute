import type { RequestHandler } from 'express';
import type { RiskCheckBody } from '../rules/requests/risk.request.js';
import { riskService } from '../services/risk.service.js';

export const riskCheck: RequestHandler = (req, res) => {
  res.json(riskService.analyze((req.body as RiskCheckBody).tools));
};
