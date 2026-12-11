import { Router } from 'express';
import { chat } from '../controllers/chat.controllers.js';
import { chatBody } from '../rules/requests/chat.request.js';
import { validate } from '../utils/validation.js';

export const chatRouter = Router();
chatRouter.post('/', validate(chatBody), chat);
