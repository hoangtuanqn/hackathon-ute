import type { RequestHandler } from 'express';
import type { ChatBody } from '../rules/requests/chat.request.js';
import { aiService } from '../services/ai.service.js';

export const chat: RequestHandler = async (req, res) => {
  const { message } = req.body as ChatBody;
  res.json(await aiService.chat(message));
};
