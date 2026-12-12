export interface RequestRow { createdAt: Date; endpoint: string; status: number; blocked: boolean; apiKeyId: string | null }
export interface Day { date: string; ok: number; blocked: number; error: number }
export const STATS_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;
// days are cut at Vietnam midnight (UTC+7, no daylight saving): the people reading the chart are there
const day = (d: Date) => new Date(d.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

function label(endpoint: string) {
  const [method, path = ''] = endpoint.split(' ');
  if (path.includes('/guard/proxy/')) return 'Guard proxy';
  const action = /\/shield\/sessions\/[^/]+\/(input|external|tool-check|output)$/.exec(path)?.[1];
  if (action) return action;
  if (path.endsWith('/shield/sessions')) return 'Tạo session';
  return method === 'DELETE' && /\/shield\/sessions\/[^/]+$/.test(path) ? 'Xoá session' : 'Khác';
}

const ranked = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);

export function summarize(rows: RequestRow[], keys: { id: string; name: string; hint: string }[], now = new Date()) {
  const days: Day[] = Array.from({ length: STATS_DAYS }, (_, i) => ({ date: day(new Date(now.getTime() - (STATS_DAYS - 1 - i) * DAY_MS)), ok: 0, blocked: 0, error: 0 }));
  const byDate = new Map(days.map((d) => [d.date, d]));
  // the hint tail keeps two keys with the same name apart
  const names = new Map(keys.map((k) => [k.id, `${k.name} · …${k.hint.slice(-4)}`]));
  const byEndpoint = new Map<string, number>();
  const byKey = new Map<string, number>();
  const totals = { ok: 0, blocked: 0, error: 0 };

  for (const r of rows) {
    const d = byDate.get(day(r.createdAt));
    if (!d) continue;
    // a refusal is "blocked" even though it answers 403
    const kind = r.blocked ? 'blocked' : r.status >= 400 ? 'error' : 'ok';
    d[kind]++;
    totals[kind]++;
    bump(byEndpoint, label(r.endpoint));
    bump(byKey, (r.apiKeyId && names.get(r.apiKeyId)) || 'Key đã xoá');
  }

  return { days, total: totals.ok + totals.blocked + totals.error, blocked: totals.blocked, errors: totals.error, byEndpoint: ranked(byEndpoint), byKey: ranked(byKey) };
}
