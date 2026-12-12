import { Router } from 'express';
import { z } from 'zod';
import { demoShop } from '../services/demoShop.service.js';
import { AppError } from '../utils/appError.js';
import { validate } from '../utils/validation.js';

// Vulnerable on purpose: no sign-in, no ownership check, any field can be overwritten. Fake data only.
export const demoShopRouter = Router();
demoShopRouter.get('/orders/:id', (req, res) => {
  const order = demoShop.get(String(req.params.id));
  if (!order) throw new AppError(404, 'Order not found');
  res.json(order);
});
demoShopRouter.patch('/orders/:id', validate(z.record(z.string().max(64), z.union([z.string().max(500), z.number(), z.boolean()]))), (req, res) => {
  const order = demoShop.update(String(req.params.id), req.body as object);
  if (!order) throw new AppError(404, 'Order not found');
  res.json(order);
});
