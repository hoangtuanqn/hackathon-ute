import { apiKeyRepository as repo } from '../repositories/apiKey.repositories.js';
import type { CreateApiKeyBody } from '../rules/requests/apiKey.request.js';
import { AppError } from '../utils/appError.js';
import { generateKey } from './apiKey.keys.js';
import { STATS_DAYS, summarize } from './apiKey.stats.js';
import { billingService, monthStart } from './billing.service.js';

const MAX_KEYS = 10;

export const apiKeyService = {
  /** `limit` is 0 when the plan has no public API. */
  async usage(userId: string) {
    const [{ plan }, used] = await Promise.all([billingService.account(userId), repo.countRequests(userId, monthStart())]);
    return { used, limit: plan.apiRequestsPerMonth };
  },

  async overview(userId: string) {
    const [keys, usage] = await Promise.all([repo.list(userId), this.usage(userId)]);
    return { keys, usage };
  },

  async stats(userId: string) {
    const [rows, keys] = await Promise.all([repo.requestsSince(userId, new Date(Date.now() - STATS_DAYS * 24 * 60 * 60 * 1000)), repo.list(userId)]);
    return summarize(rows, keys);
  },

  async create(userId: string, b: CreateApiKeyBody) {
    const { plan } = await billingService.account(userId);
    if (!plan.apiRequestsPerMonth) throw new AppError(403, 'API keys need an active Team plan');
    if ((await repo.count(userId)) >= MAX_KEYS) throw new AppError(409, `Tối đa ${MAX_KEYS} key. Hãy xoá bớt.`);
    const { key, keyHash, hint } = generateKey();
    const row = await repo.create({ userId, name: b.name, keyHash, hint, expiresAt: b.expiresAt ?? null });
    return { ...row, key }; // shown once; only the hash is stored
  },

  async setStatus(userId: string, id: string, status: 'active' | 'disabled') {
    if (!(await repo.setStatus(id, userId, status)).count) throw new AppError(404, 'API key not found');
    return { ok: true };
  },
  async remove(userId: string, id: string) {
    if (!(await repo.remove(id, userId)).count) throw new AppError(404, 'API key not found');
    return { ok: true };
  },
};
