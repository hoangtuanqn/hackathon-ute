// Calls the customer's API without letting a registered URL reach our own network (SSRF).
import { lookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { env } from '../../configs/env.js';

/** The built-in vulnerable shop used for the demo: the one internal address allowed. */
export const DEMO_BASE_URL = `http://localhost:${env.PORT}/api/v1/demo-shop`;

const PRIVATE = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['224.0.0.0', 3]] as const) PRIVATE.addSubnet(net, bits, 'ipv4');
for (const [net, bits] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]] as const) PRIVATE.addSubnet(net, bits, 'ipv6');

const isPrivate = (ip: string) => PRIVATE.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');

export function isAllowedBaseUrl(raw: string): boolean {
  if (raw === DEMO_BASE_URL) return true;
  const url = URL.parse(raw);
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return false;
  const host = url.hostname.replace(/^\[|\]$/g, '');
  return !(isIP(host) ? isPrivate(host) : host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal'));
}

// checked at connect time, so a name that resolves to a private address later is refused too
const publicOnly: LookupFunction = (host, options, done) =>
  lookup(host, { ...options, all: true }, (err, found) => {
    if (err) return done(err, '', 4);
    if (!found.length || found.some((a) => isPrivate(a.address))) return done(new Error('blocked address'), '', 4);
    if (options.all) return (done as (e: null, a: typeof found) => void)(null, found);
    done(null, found[0]!.address, found[0]!.family);
  });

export interface UpstreamReply { status: number; data: unknown; isJson: boolean }

/** No redirects, 10 s, 1 MB. */
export function callUpstream(baseUrl: string, path: string, method: string, headers: Record<string, string>, body?: unknown): Promise<UpstreamReply> {
  if (!isAllowedBaseUrl(baseUrl)) return Promise.reject(new Error('blocked address'));
  const url = new URL(baseUrl.replace(/\/$/, '') + path);
  const payload = body === undefined ? undefined : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).request(
      url,
      {
        method,
        headers: { accept: 'application/json', ...headers, ...(payload && { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(payload)) }) },
        signal: AbortSignal.timeout(10_000),
        ...(baseUrl !== DEMO_BASE_URL && { lookup: publicOnly }),
      },
      (res) => {
        const chunks: Buffer[] = [];
        let size = 0;
        res.on('data', (c: Buffer) => {
          if ((size += c.length) > 1_000_000) return void req.destroy(new Error('response too large'));
          chunks.push(c);
        });
        res.on('error', reject);
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode ?? 502, data: JSON.parse(Buffer.concat(chunks).toString('utf8')), isJson: true });
          } catch {
            resolve({ status: res.statusCode ?? 502, data: null, isJson: false });
          }
        });
      },
    );
    req.on('error', reject);
    req.end(payload);
  });
}
