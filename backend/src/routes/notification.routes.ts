import { Router } from 'express';
import { linkCode, status, test, unlink, updatePrefs } from '../controllers/notification.controllers.js';
import { prefsBody } from '../rules/requests/notification.request.js';
import { validate } from '../utils/validation.js';

export const notificationRouter = Router();
notificationRouter.get('/', status);
notificationRouter.patch('/', validate(prefsBody), updatePrefs);
notificationRouter.post('/telegram/link-code', linkCode);
notificationRouter.post('/telegram/test', test);
notificationRouter.delete('/telegram', unlink);
