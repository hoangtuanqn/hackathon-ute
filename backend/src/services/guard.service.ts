import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../configs/env.js';
import { guardRepository } from '../repositories/guard.repositories.js';
import { routeSchema, type CreateGuardApiBody, type GuardRoute } from '../rules/requests/guard.request.js';
import { AppError } from '../utils/appError.js';
import { checkBody, maskResponse, matchRoute, ownedBy, suggestRoute } from './guard/rules.js';
import { callUpstream, isAllowedBaseUrl } from './guard/upstream.js';

export const hashKey = (key: string) => createHash('sha256').update(key).digest('hex');

// the customer's JWT secret is encrypted at rest, so a database dump alone does not forge their users
const vaultKey = createHash('sha256').update(`guard:${env.JWT_SECRET}`).digest();
function seal(text: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', vaultKey, iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
function open(sealed: string): string {
  const raw = Buffer.from(sealed, 'base64');
  const d = createDecipheriv('aes-256-gcm', vaultKey, raw.subarray(0, 12)).setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
}

export interface GuardResult { status: number; rule: string; body: unknown }
const deny = (status: number, rule: string, message: string, details?: unknown): GuardResult => ({ status, rule, body: { error: { message, details: { rule, ...(details ? { fields: details } : {}) } } } });

export interface ProxyInput { method: string; path: string; hasQuery: boolean; authorization?: string | undefined; body: unknown }
type Api = NonNullable<Awaited<ReturnType<typeof guardRepository.findByKeyHash>>>;

/** API key is already checked. Order: route, input, identity, ownership, call, ownership again, mask. Anything unsure is refused. */
async function run(api: Api, i: ProxyInput): Promise<GuardResult> {
  const route = matchRoute(routeSchema.array().parse(api.routes), i.method, i.path);
  if (!route) return deny(404, 'unknown-route', 'Endpoint này chưa được khai báo trong Guard');
  if (i.hasQuery) return deny(400, 'unknown-field', 'Query string chưa được khai báo');
  const body = checkBody(route, i.body);
  if (!body.success) return deny(400, 'invalid-input', 'Dữ liệu gửi lên không hợp lệ', body.error.issues.map((x) => (x.code === 'unrecognized_keys' ? `field lạ: ${x.keys.join(', ')}` : `${x.path.join('.') || '(body)'}: ${x.message}`)));

  const headers: Record<string, string> = i.authorization ? { authorization: i.authorization } : {};
  const writes = i.method !== 'GET';
  const send = writes && route.body ? body.data : undefined;

  let userId = '';
  if (route.ownerField) {
    if (!api.secret) return deny(500, 'no-secret', 'Route kiểm tra chủ sở hữu nhưng API chưa có JWT secret');
    try {
      const claims = jwt.verify((i.authorization ?? '').replace(/^Bearer /, ''), open(api.secret), { algorithms: ['HS256'] });
      if (typeof claims === 'string' || !claims.sub) throw new Error('no sub');
      userId = claims.sub;
    } catch {
      return deny(401, 'bad-token', 'Token người dùng không hợp lệ');
    }
    const notOwner = () => deny(403, 'bola', 'Chặn: bạn không phải chủ của dữ liệu này');
    if (i.method === 'POST') {
      const claimed = (body.data as Record<string, unknown>)[route.ownerField];
      if (claimed !== undefined && String(claimed) !== userId) return notOwner();
    } else if (writes) {
      // a write must be refused BEFORE it happens, so read the record first
      const current = await callUpstream(api.baseUrl, i.path, 'GET', headers);
      if (current.status !== 200 || !ownedBy(current.data, route.ownerField, userId)) return notOwner();
      const moved = (body.data as Record<string, unknown>)[route.ownerField];
      if (moved !== undefined && String(moved) !== userId) return notOwner();
    }
  }

  const reply = await callUpstream(api.baseUrl, i.path, i.method, headers, send);
  if (reply.status >= 300) return deny(reply.status >= 400 ? reply.status : 502, 'upstream-error', 'API gốc trả lỗi');
  if (!reply.isJson) return deny(502, 'not-json', 'API gốc không trả JSON nên Guard không kiểm tra được');
  if (route.ownerField && !writes && !ownedBy(reply.data, route.ownerField, userId)) return deny(403, 'bola', 'Chặn: bạn không phải chủ của dữ liệu này');
  const masked = maskResponse(reply.data, route.sensitive);
  return { status: reply.status, rule: JSON.stringify(masked) === JSON.stringify(reply.data) ? 'allow' : 'masked', body: masked };
}

export const guardService = {
  async create(userId: string, b: CreateGuardApiBody) {
    if (!isAllowedBaseUrl(b.baseUrl)) throw new AppError(400, 'URL phải là https tới máy chủ công khai');
    if ((await guardRepository.count(userId)) >= 10) throw new AppError(409, 'Tối đa 10 API. Hãy xoá bớt.');
    const routes: GuardRoute[] = b.samples.map(suggestRoute);
    // ownership can only be enforced when we can verify who is calling
    if (!b.jwtSecret) for (const r of routes) r.ownerField = undefined;
    const apiKey = `gk_${randomBytes(24).toString('base64url')}`;
    const api = await guardRepository.create({ userId, name: b.name, baseUrl: b.baseUrl, keyHash: hashKey(apiKey), secret: b.jwtSecret ? seal(b.jwtSecret) : null, routes });
    return { ...api, apiKey }; // shown once; only the hash is stored
  },

  list: (userId: string) => guardRepository.list(userId),
  logs: (userId: string, id: string) => guardRepository.logs(id, userId),

  async updateRoutes(userId: string, id: string, routes: GuardRoute[]) {
    if (!(await guardRepository.updateRoutes(id, userId, routes)).count) throw new AppError(404, 'API not found');
    return { ok: true };
  },
  async remove(userId: string, id: string) {
    if (!(await guardRepository.remove(id, userId)).count) throw new AppError(404, 'API not found');
    return { ok: true };
  },

  async proxy(apiKey: string, i: ProxyInput): Promise<GuardResult> {
    const api = apiKey ? await guardRepository.findByKeyHash(hashKey(apiKey)) : null;
    if (!api) return deny(401, 'bad-key', 'Thiếu hoặc sai x-guard-key');
    let result: GuardResult;
    try {
      result = await run(api, i);
    } catch (err) {
      console.error('guard proxy failed', err);
      result = deny(502, 'upstream-unreachable', 'Không gọi được API gốc');
    }
    await guardRepository.addLog({ apiId: api.id, method: i.method, path: i.path.slice(0, 200), status: result.status, rule: result.rule });
    return result;
  },
};
