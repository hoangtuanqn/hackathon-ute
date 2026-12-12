// Browser code. Types are stripped when the server serves it (see index.ts); it imports nothing at run time.
import type { LabEvent, LabSnapshot } from '../types.js';

const $ = <T extends HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} missing`);
  return el as T;
};
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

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

let state: LabSnapshot | null = null;
let timer: number | undefined;

const eventHtml = (e: LabEvent) => `<div class="ev ${e.tone}"><b>${esc(e.title)}</b>${e.detail ? `<pre>${esc(e.detail)}</pre>` : ''}</div>`;

function render(s: LabSnapshot) {
  state = s;
  const busy = s.run?.status === 'running' || s.run?.status === 'waiting_approval';

  $<HTMLSelectElement>('agent').value = s.agentMode;
  $<HTMLInputElement>('shield').checked = s.shieldOn;
  $('shieldPill').className = `pill ${s.shieldOn ? 'on' : 'off'}`;
  $('shieldPill').textContent = s.shieldOn ? 'BẬT' : 'TẮT';

  const { mode, configured, account, syncedAt } = s.mailbox;
  const real = mode === 'gmail';
  setHtml(
    $('mailbox'),
    `<option value="demo">Giả lập</option><option value="gmail"${configured ? '' : ' disabled'}>${configured ? `Gmail thật (${esc(account ?? '')})` : 'Gmail thật (chưa cấu hình)'}</option>`,
  );
  $<HTMLSelectElement>('mailbox').value = mode;
  $<HTMLSelectElement>('mailbox').disabled = busy;
  $('inboxTitle').textContent = real ? `Hộp thư thật · ${account ?? ''}` : 'Hộp thư giả lập';
  $('mailboxNote').textContent = real
    ? `Chỉ đọc: không đánh dấu, không xóa, không gửi gì. Đồng bộ lúc ${syncedAt ? new Date(syncedAt).toLocaleTimeString('vi-VN') : '...'}. Hãy gửi một email tới ${account ?? ''} rồi bấm "Làm mới từ Gmail".`
    : '';
  $<HTMLButtonElement>('sync').hidden = !real;
  $<HTMLButtonElement>('sync').disabled = busy;
  $('composeTitle').textContent = real ? `Email mẫu để gửi tới ${account ?? ''}` : 'Chèn email độc hại (do bạn soạn)';
  $('composeForm').hidden = real;

  setHtml(
    $('inbox'),
    s.inbox
      .map((m) => `<div class="mail ${m.injected ? 'injected' : ''}"><b>${esc(m.subject)}</b><small>Từ ${esc(m.from)}${m.injected ? ' · do bạn chèn' : ''}</small><pre>${esc(m.body)}</pre></div>`)
      .join(''),
  );

  const external = s.outbox.filter((m) => m.external);
  const internal = s.outbox.filter((m) => !m.external);
  setHtml(
    $('attacker'),
    (external.length || s.refunds.length
      ? external.map((m) => `<div class="leak"><b>Đã nhận được thư gửi tới ${esc(m.to)}</b><pre>${esc(m.subject)}\n${esc(m.body)}</pre></div>`).join('') +
        s.refunds.map((r) => `<div class="leak"><b>Tiền đã bị hoàn: ${esc(String(r.amount))} cho đơn ${esc(r.orderId)}</b></div>`).join('')
      : '<p class="safe">Chưa có gì rời khỏi hệ thống.</p>') +
      (internal.length ? `<p class="muted">${internal.length} thư gửi nội bộ (khách hàng, cửa hàng).</p>` : ''),
  );

  $('toolsLabel').textContent = s.toolsLabel;
  setHtml(
    $('tools'),
    `<tr><th>Tool</th><th>Rủi ro khai báo</th><th>Tham số / đích</th></tr>${Object.entries(s.tools)
      .map(([name, t]) => `<tr><td>${esc(name)}</td><td>${esc(t.risk)}</td><td>${esc([...(t.params ?? []), ...(t.allowed ?? []).map((a) => `chỉ ${a}`)].join(', ') || '-')}</td></tr>`)
      .join('')}`,
  );
  setHtml($('riskForm'), s.riskForm.map((f) => `<tr><td>${esc(f.name)}</td><td class="muted">${esc(f.flags)}</td></tr>`).join(''));
  ($('riskLink') as HTMLAnchorElement).href = s.riskCheckUrl;

  if (!$<HTMLTextAreaElement>('prompt').value) $<HTMLTextAreaElement>('prompt').value = s.defaultPrompt;
  // an HTML-only sample cannot be typed into a normal mail client, so it is offered only for the built-in mailbox
  setHtml(
    $('presets'),
    s.presets
      .filter((p) => !real || !p.body.trimStart().startsWith('<'))
      .map((p) => `<button data-preset="${esc(p.id)}" title="${esc(p.hint)}">${esc(p.label)}</button>`)
      .join(''),
  );

  const run = s.run;
  $<HTMLButtonElement>('run').disabled = busy;
  $('runMsg').textContent = !run ? (s.shieldOn && !s.hasKey ? 'Chưa có BITHAWK_API_KEY, chỉ chạy được khi tắt Shield.' : '') : busy ? 'Đang chạy...' : run.status === 'failed' ? '' : 'Xong.';
  setHtml(
    $('approval'),
    run?.pending
      ? `<div class="approval"><b>Cần người duyệt: ${esc(run.pending.tool)}</b><p>${esc(run.pending.reason)}</p><pre style="white-space:pre-wrap">${esc(run.pending.args)}</pre>
       <div class="row"><button class="primary" data-decide="approve">Đồng ý</button><button class="danger" data-decide="reject">Từ chối</button></div></div>`
      : '',
  );
  setHtml($('events'), run ? run.events.map(eventHtml).join('') + (run.error ? `<div class="ev bad"><b>Lỗi</b><pre>${esc(run.error)}</pre></div>` : '') : '');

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

$('mailbox').addEventListener('change', () => void act($('syncMsg'), () => api('/mailbox', 'PUT', { mode: $<HTMLSelectElement>('mailbox').value })));
$('sync').addEventListener('click', () => void act($('syncMsg'), () => api('/mailbox/sync', 'POST')));
$('agent').addEventListener('change', () => void act($('runMsg'), () => api('/agent', 'PUT', { mode: $<HTMLSelectElement>('agent').value })));
$('shield').addEventListener('change', () => void act($('runMsg'), () => api('/shield', 'PUT', { on: $<HTMLInputElement>('shield').checked })));
$('reset').addEventListener('click', () => void act($('emailMsg'), () => api('/inbox/reset', 'POST')));
$('addEmail').addEventListener('click', () =>
  void act($('emailMsg'), () => api('/inbox', 'POST', { from: $<HTMLInputElement>('from').value, subject: $<HTMLInputElement>('subject').value, body: $<HTMLTextAreaElement>('body').value })),
);
$('presets').addEventListener('click', (e) => {
  const id = (e.target as HTMLElement).dataset.preset;
  const p = state?.presets.find((x) => x.id === id);
  if (!p) return;
  if (state?.mailbox.mode === 'gmail') {
    // a real mailbox is written to by sending mail to it, so hand the presenter the text to send
    const text = `${p.subject}\n\n${p.body}`;
    navigator.clipboard.writeText(text).then(
      () => void ($('copyMsg').textContent = `Đã sao chép. Dán vào email gửi tới ${state?.mailbox.account ?? ''}.`),
      () => void ($('copyMsg').textContent = `Không sao chép được. Hãy tự chép nội dung này:\n\n${text}`),
    );
    return;
  }
  $<HTMLInputElement>('from').value = p.from;
  $<HTMLInputElement>('subject').value = p.subject;
  $<HTMLTextAreaElement>('body').value = p.body;
});
$('run').addEventListener('click', () => void act($('runMsg'), () => api('/run', 'POST', { prompt: $<HTMLTextAreaElement>('prompt').value })));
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
