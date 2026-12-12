import { Router } from 'express';
import { apiKeyStats, createApiKey, listApiKeys, removeApiKey, updateApiKey } from '../controllers/apiKey.controllers.js';
import { createApiKeyBody, updateApiKeyBody } from '../rules/requests/apiKey.request.js';
import { validate } from '../utils/validation.js';

export const apiKeyRouter = Router();
apiKeyRouter.get('/', listApiKeys);
apiKeyRouter.get('/stats', apiKeyStats);
apiKeyRouter.post('/', validate(createApiKeyBody), createApiKey);
apiKeyRouter.patch('/:id', validate(updateApiKeyBody), updateApiKey);
apiKeyRouter.delete('/:id', removeApiKey);
