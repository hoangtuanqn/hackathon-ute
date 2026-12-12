import { Router } from 'express';
import { createInvoice, downgrade, invoice, overview } from '../controllers/billing.controllers.js';
import { changePlanBody, createInvoiceBody } from '../rules/requests/billing.request.js';
import { validate } from '../utils/validation.js';

export const billingRouter = Router();
billingRouter.get('/', overview);
billingRouter.post('/invoices', validate(createInvoiceBody), createInvoice);
billingRouter.get('/invoices/:id', invoice);
billingRouter.post('/plan', validate(changePlanBody), downgrade);
