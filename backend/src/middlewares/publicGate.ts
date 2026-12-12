// The one gate instance every public route shares, so an account has a single rate bucket.
import { apiKeyRepository } from '../repositories/apiKey.repositories.js';
import { apiKeyService } from '../services/apiKey.service.js';
import { createPublicGate } from './publicApi.middlewares.js';

export const publicGate = createPublicGate({
  findKey: apiKeyRepository.findByHash,
  quota: (userId) => apiKeyService.usage(userId),
  record: apiKeyRepository.recordRequest,
});
