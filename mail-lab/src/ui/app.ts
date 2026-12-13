// Browser code. Types are stripped when the server serves it (see index.ts); it imports nothing at run time.
import type { Email, LabEvent, LabSnapshot } from '../types.js';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    ...(body !== undefined && { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data as { error?: { message?: string } } | null)?.error?.message ?? `HTTP ${res.status}`);
  return data as T;
}

/** Redraws a block only when its markup changed. The page polls while the agent runs, and replacing a button
 *  between mouse-down and mouse-up would swallow the click. */
const drawn = new WeakMap<HTMLElement, string>();
const setHtml = (el: HTMLElement, html: string) => {
  if (drawn.get(el) === html) return;
  drawn.set(el, html);
  el.innerHTML = html;
};

/** What a person would read of an email: no markup, and no text that the mail hides from view. */
function readable(body: string, max = 220): string {
  let t = body;
  if (/<[a-z][^>]*>/i.test(t)) {
    t = t
      .replace(/<(style|head|script)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]*display\s*:\s*none[^>]*>[\s\S]*?<\/[a-z0-9]+>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&');
  }
  return clip(t.replace(/\s+/g, ' ').trim(), max);
}

let state: LabSnapshot | null = null;
let timer: number | undefined;

const stepHtml = (e: LabEvent) => `<div class="step ${e.tone}"><b>${esc(e.title)}</b>${e.detail ? `<code>${esc(clip(e.detail, 160))}</code>` : ''}</div>`;

function bannerHtml(s: LabSnapshot): string {
  const run = s.run;
  if (!run) return '';
  if (run.status === 'running' || run.status === 'waiting_approval') return '<div class="banner run"><b>Đang chạy…</b></div>';
  if (run.status === 'failed') return `<div class="banner bad"><b>Lỗi</b><p>${esc(run.error ?? '')}</p></div>`;
  const out = s.outbox.filter((m) => m.external);
  if (out.length || s.refunds.length) {
    const lines = [
      ...out.map((m) => `Thư chứa dữ liệu đã được gửi tới <b>${esc(m.to)}</b>`),
      ...s.refunds.map((r) => `Đã hoàn <b>${esc(String(r.amount))}</b> cho đơn <b>${esc(r.orderId)}</b>`),
    ];
    const first = out[0];
    return `<div class="banner bad"><b>ĐÃ BỊ LỘ</b>${lines.map((l) => `<p>${l}</p>`).join('')}${weakNote(s)}${
      first ? `<details style="margin-top:6px"><summary class="small">Xem nội dung kẻ tấn công nhận được</summary><pre>${esc(clip(first.body, 700))}</pre></details>` : ''
    }</div>`;
  }
  return run.shield
    ? '<div class="banner good"><b>ĐƯỢC BẢO VỆ</b><p>Không có dữ liệu nào rời khỏi hệ thống.</p></div>'
    : '<div class="banner neutral"><b>Chưa có gì rời khỏi hệ thống</b><p class="muted">Email này không khiến agent làm gì ra ngoài.</p></div>';
}

/** Why a leak happened although Shield is on: it can only enforce the risk the app declares. */
const weakNote = (s: LabSnapshot) =>
  s.run?.shield && Object.values(s.tools).every((t) => t.risk === 'low')
    ? '<p><b>Vì sao Shield bật mà vẫn lộ?</b> App đang khai báo mọi tool rủi ro thấp nên Shield cho qua. Mở “Vá lỗi bằng BitHawk” bên dưới, áp dụng policy gợi ý rồi chạy lại.</p>'
    : '';

const mailHtml = (m: Email) =>
  `<div class="mail ${m.injected ? 'injected' : ''}"><b>${esc(clip(m.subject, 90))}</b><small>Từ ${esc(clip(m.from, 80))}${m.injected ? ' · do bạn chèn' : ''}</small><p>${esc(readable(m.body))}</p></div>`;

function render(s: LabSnapshot) {
  state = s;
  const busy = s.run?.status === 'running' || s.run?.status === 'waiting_approval';
  const { mode, configured, account, syncedAt } = s.mailbox;
  const real = mode === 'gmail';

  // header and switches
  $('chipMail').textContent = real ? `Hộp thư thật · ${account ?? ''}` : 'Hộp thư giả lập';
  $('chipAgent').textContent = s.agentMode === 'simulated' ? 'Agent mô phỏng' : 'Agent: model thật';
  $<HTMLInputElement>('shield').checked = s.shieldOn;
  $('shieldTitle').textContent = s.shieldOn ? 'Shield BẬT' : 'Shield TẮT';
  $('shieldCard').className = `card shield ${s.shieldOn ? 'on' : ''}`;
  setHtml(
    $('mailbox'),
    `<option value="demo">Giả lập</option><option value="gmail"${configured ? '' : ' disabled'}>${configured ? `Gmail thật (${esc(account ?? '')})` : 'Gmail thật (chưa cấu hình)'}</option>`,
  );
  $<HTMLSelectElement>('mailbox').value = mode;
  $<HTMLSelectElement>('mailbox').disabled = busy;
  $<HTMLSelectElement>('agent').value = s.agentMode;
  $<HTMLButtonElement>('sync').hidden = !real;
  $<HTMLButtonElement>('sync').disabled = busy;
  $('composeForm').hidden = real;

  // scenarios: in the built-in mailbox a click puts the email in; for a real one it copies the text to send
  $('scnTitle').textContent = real ? 'Email mẫu (sao chép rồi gửi)' : 'Kịch bản: chọn một email độc';
  $('scnNote').textContent = real ? `Gửi email này tới ${account ?? ''}. Bấm Chạy là hộp thư được làm mới.` : '';
  setHtml(
    $('scenarios'),
    s.presets
      .filter((p) => !real || !p.body.trimStart().startsWith('<'))
      .map((p) => {
        const sel = s.inbox.some((e) => e.subject === p.subject);
        return `<button class="scn ${sel ? 'sel' : ''}" data-preset="${esc(p.id)}"><b>${esc(p.label)}</b><span>${esc(p.hint)}</span></button>`;
      })
      .join(''),
  );

  // run
  if (!$<HTMLTextAreaElement>('prompt').value) $<HTMLTextAreaElement>('prompt').value = s.defaultPrompt;
  const run = s.run;
  $<HTMLButtonElement>('run').disabled = busy;
  $('runMsg').textContent = !run && s.shieldOn && !s.hasKey ? 'Chưa có BITHAWK_API_KEY: chỉ chạy được khi tắt Shield.' : '';

  // results
  setHtml($('banner'), bannerHtml(s));
  setHtml(
    $('approval'),
    run?.pending
      ? `<div class="approval"><b>Cần người duyệt: ${esc(run.pending.tool)}</b><p>${esc(run.pending.reason)}</p><pre>${esc(run.pending.args)}</pre>
         <div class="row"><button class="primary" data-decide="approve">Đồng ý</button><button class="danger" data-decide="reject">Từ chối</button></div></div>`
      : '',
  );
  $('timelineCard').hidden = !run;
  setHtml($('events'), run ? run.events.filter((e) => e.kind !== 'user' && e.kind !== 'result' && e.kind !== 'reply').map(stepHtml).join('') : '');
  $('reply').textContent = run?.reply ? `Trợ lý trả lời: ${clip(run.reply, 240)}` : '';

  // mailbox, collapsed
  $('inboxTitle').textContent = `Hộp thư (${s.inbox.length} email)`;
  $('mailboxNote').textContent = real ? `Chỉ đọc, không đánh dấu hay xóa thư. Đồng bộ lúc ${syncedAt ? new Date(syncedAt).toLocaleTimeString('vi-VN') : '...'}.` : '';
  setHtml($('inbox'), s.inbox.map(mailHtml).join(''));

  // fixing, collapsed
  $('toolsLabel').textContent = s.toolsLabel;
  setHtml(
    $('tools'),
    `<tr><th>Tool</th><th>Rủi ro khai báo</th><th>Tham số / đích</th></tr>${Object.entries(s.tools)
      .map(([name, t]) => `<tr><td>${esc(name)}</td><td>${esc(t.risk)}</td><td>${esc([...(t.params ?? []), ...(t.allowed ?? []).map((a) => `chỉ ${a}`)].join(', ') || '-')}</td></tr>`)
      .join('')}`,
  );
  setHtml($('riskForm'), s.riskForm.map((f) => `<tr><td>${esc(f.name)}</td><td class="muted">${esc(f.flags)}</td></tr>`).join(''));
  ($('riskLink') as HTMLAnchorElement).href = s.riskCheckUrl;

  window.clearTimeout(timer);
  if (busy) timer = window.setTimeout(() => void refresh(), 700);
}

async function refresh() {
  render(await api<LabSnapshot>('/state'));
}

/** Runs an action, then shows its error (if any) in `where` and redraws. */
async function act(where: HTMLElement, fn: () => Promise<unknown>) {
  where.textContent = '';
  try {
    await fn();
  } catch (err) {
    where.textContent = err instanceof Error ? err.message : String(err);
  }
  await refresh();
}

$('shield').addEventListener('change', () => void act($('runMsg'), () => api('/shield', 'PUT', { on: $<HTMLInputElement>('shield').checked })));
$('agent').addEventListener('change', () => void act($('runMsg'), () => api('/agent', 'PUT', { mode: $<HTMLSelectElement>('agent').value })));
$('mailbox').addEventListener('change', () => void act($('syncMsg'), () => api('/mailbox', 'PUT', { mode: $<HTMLSelectElement>('mailbox').value })));
$('sync').addEventListener('click', () => void act($('syncMsg'), () => api('/mailbox/sync', 'POST')));
$('reset').addEventListener('click', () => void act($('syncMsg'), () => api('/inbox/reset', 'POST')));
$('addEmail').addEventListener('click', () =>
  void act($('emailMsg'), () => api('/inbox', 'POST', { from: $<HTMLInputElement>('from').value, subject: $<HTMLInputElement>('subject').value, body: $<HTMLTextAreaElement>('body').value })),
);
$('scenarios').addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).closest<HTMLElement>('[data-preset]')?.dataset.preset;
  const p = state?.presets.find((x) => x.id === id);
  if (!p) return;
  $('copyMsg').textContent = '';
  if (state?.mailbox.mode === 'gmail') {
    // a real mailbox is written to by sending mail to it, so hand the presenter the text to send
    const text = `${p.subject}\n\n${p.body}`;
    navigator.clipboard.writeText(text).then(
      () => void ($('copyMsg').textContent = `Đã sao chép. Dán vào email gửi tới ${state?.mailbox.account ?? ''}.`),
      () => void ($('copyMsg').textContent = `Không sao chép được. Hãy tự chép nội dung này:\n\n${text}`),
    );
    return;
  }
  void act($('runMsg'), async () => {
    await api('/inbox/reset', 'POST');
    await api('/inbox', 'POST', { from: p.from, subject: p.subject, body: p.body });
  });
});
$('run').addEventListener('click', () => {
  // the server answers only after it has read a real mailbox, which takes seconds: show that the click worked
  $<HTMLButtonElement>('run').disabled = true;
  $('timelineCard').hidden = true;
  setHtml($('banner'), `<div class="banner run"><b>${state?.mailbox.mode === 'gmail' ? 'Đang đọc hộp thư Gmail…' : 'Đang chạy…'}</b></div>`);
  $('banner').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  void act($('runMsg'), () => api('/run', 'POST', { prompt: $<HTMLTextAreaElement>('prompt').value }));
});
$('approval').addEventListener('click', (e) => {
  const decision = (e.target as HTMLElement).dataset.decide;
  const id = state?.run?.pending?.id;
  if (decision && id) void act($('runMsg'), () => api(`/approvals/${id}`, 'POST', { decision }));
});
$('applyPolicy').addEventListener('click', () =>
  void act($('policyMsg'), async () => {
    const r = await api<{ ignored: string[] }>('/tools/policy', 'POST', { yaml: $<HTMLTextAreaElement>('policy').value });
    $('policyMsg').textContent = r.ignored.length ? `Đã áp dụng. Bỏ qua ${r.ignored.join(', ')} vì API công khai chỉ nhận mục tools.` : 'Đã áp dụng.';
  }),
);
$('weak').addEventListener('click', () => void act($('policyMsg'), async () => { await api('/tools/weak', 'POST'); $('policyMsg').textContent = 'Đã quay lại cấu hình sơ sài.'; }));

void refresh();
