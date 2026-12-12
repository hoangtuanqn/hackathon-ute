import { isValidElement, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { NavLink, useLocation } from 'react-router';
import PageHeader from '@/components/ui/PageHeader';
import { useScrollSpy } from '@/hooks/useScrollSpy';
import { cn } from '@/lib/utils';
import apiReference from '../../../../docs/api-reference.vi.md?raw';
import guide from '../../../../docs/shield-guide.vi.md?raw';

// The page renders the repo's own docs files, so the docs and the UI cannot drift apart.
const text = (n: ReactNode): string => (Array.isArray(n) ? n.map(text).join('') : typeof n === 'string' || typeof n === 'number' ? String(n) : '');
// accents are folded so Vietnamese headings still give readable, unique ids
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const split = (title: string) => {
  const m = /^(\d+)\.\s+(.*)$/.exec(title);
  return { num: m?.[1], label: m?.[2] ?? title };
};

const toDoc = (path: string, label: string, subtitle: string, body: string) => {
  const sections = [...body.matchAll(/^## (.+)$/gm)].map((m) => ({ id: slug(m[1]!), ...split(m[1]!) }));
  return { path, label, subtitle, body, sections, ids: sections.map((s) => s.id) };
};
const DOCS = [
  toDoc('/docs', 'Hướng dẫn Shield', 'Bảo vệ AI agent bằng BitHawk Shield: cài đặt, chính sách, phê duyệt và bản demo.', guide),
  toDoc('/docs/api', 'Tham chiếu API', 'Gọi BitHawk qua HTTP bằng API key: xác thực, endpoint, lỗi và giới hạn.', apiReference),
] as const;

function CodeBlock({ children }: { children: ReactNode }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const code = isValidElement(children) ? (children as ReactElement<{ className?: string; children?: ReactNode }>) : null;
  const lang = /language-(\w+)/.exec(code?.props.className ?? '')?.[1] ?? 'text';
  const body = text(code?.props.children).replace(/\n$/, '');

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const copy = () => {
    if (!navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(body).then(() => {
      setCopied(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setCopied(false), 1500);
    }).catch(() => undefined);
  };
  return (
    <div className="mt-5 overflow-hidden rounded-xl border border-ink2 bg-ink2 shadow-sm">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-white/50">
        <span className="font-mono uppercase tracking-wide">{lang}</span>
        <button type="button" onClick={copy} className="rounded px-2 py-0.5 font-medium text-white/70 transition-colors hover:bg-white/10 hover:text-white">{copied ? 'Đã chép' : 'Sao chép'}</button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-slate-100">{body}</pre>
    </div>
  );
}

const md: Components = {
  h1: () => null, // the page header already shows the title
  h2: ({ children }) => {
    const t = text(children);
    const { num, label } = split(t);
    return (
      <h2 id={slug(t)} className="mt-14 flex scroll-mt-24 items-center gap-3 border-b border-line pb-3 text-xl font-semibold tracking-[-0.01em] text-ink first:mt-0">
        {num && <span className="grid h-7 min-w-7 place-items-center rounded-lg bg-blue/10 px-1.5 font-mono text-sm text-blue">{num}</span>}
        {label}
      </h2>
    );
  },
  h3: ({ children }) => <h3 id={slug(text(children))} className="mt-8 scroll-mt-24 text-base font-semibold text-ink">{children}</h3>,
  p: ({ children }) => <p className="mt-4 leading-7 text-ink/80">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  ul: ({ children }) => <ul className="mt-4 list-disc space-y-2 pl-6 leading-7 text-ink/80 marker:text-blue/60">{children}</ul>,
  ol: ({ children }) => <ol className="mt-4 list-decimal space-y-2 pl-6 leading-7 text-ink/80 marker:font-semibold marker:text-blue">{children}</ol>,
  a: ({ href, children }) => <a href={href} className="font-medium text-blue underline decoration-blue/30 underline-offset-2 hover:decoration-blue">{children}</a>,
  pre: ({ children }) => <CodeBlock>{children}</CodeBlock>,
  code: ({ className, children }) => (className ? <code className={className}>{children}</code> : <code className="rounded-md border border-line bg-cream px-1.5 py-0.5 font-mono text-[13px] text-ink">{children}</code>),
  table: ({ children }) => <div className="mt-5 overflow-x-auto rounded-xl border border-line bg-paper"><table className="w-full border-collapse text-left text-sm">{children}</table></div>,
  th: ({ children }) => <th className="whitespace-nowrap bg-cream px-4 py-2.5 text-xs font-semibold text-sub">{children}</th>,
  td: ({ children }) => <td className="border-t border-line px-4 py-3 align-top leading-6 text-ink/80">{children}</td>,
  blockquote: ({ children }) => <blockquote className="mt-5 rounded-r-xl border-l-4 border-blue/50 bg-blue/[.04] px-4 py-3 text-sub [&>p]:mt-0">{children}</blockquote>,
};

export default function Docs() {
  const { pathname } = useLocation();
  const doc = pathname.startsWith('/docs/api') ? DOCS[1] : DOCS[0];
  const { sections } = doc;
  const active = useScrollSpy(doc.ids);
  return (
    <>
      <PageHeader title="Tài liệu" subtitle={doc.subtitle} />
      <nav aria-label="Chọn tài liệu" className="mb-6 flex gap-6 border-b border-line">
        {DOCS.map((d) => (
          <NavLink key={d.path} to={d.path} end className={({ isActive }) => cn('-mb-px border-b-2 pb-2.5 text-sm font-semibold transition-colors', isActive ? 'border-blue text-blue' : 'border-transparent text-sub hover:text-ink')}>
            {d.label}
          </NavLink>
        ))}
      </nav>
      <details className="mb-6 rounded-xl border border-line bg-paper lg:hidden">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-ink">
          Mục lục trong trang ({sections.length} mục)
        </summary>
        <ul className="space-y-1 border-t border-line p-2">
          {sections.map((s) => (
            <li key={s.id}>
              <a
                href={`#${s.id}`}
                className={cn(
                  'flex items-baseline gap-2.5 rounded-lg px-3 py-2 text-sm leading-snug transition-colors',
                  active === s.id ? 'bg-blue/10 font-semibold text-blue' : 'text-sub hover:bg-cream hover:text-ink',
                )}
              >
                <span className="w-4 shrink-0 text-right font-mono text-xs tabular-nums opacity-60">{s.num ?? ''}</span>
                <span>{s.label}</span>
              </a>
            </li>
          ))}
        </ul>
      </details>
      <div className="grid items-start gap-10 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Trong trang này" className="hidden rounded-xl border border-line bg-paper p-3 lg:sticky lg:top-6 lg:block">
          <p className="px-3 pb-2 pt-1 text-xs font-semibold text-sub">Trong trang này</p>
          <ul className="space-y-1">
            {sections.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  aria-current={active === s.id ? 'true' : undefined}
                  className={cn(
                    'flex items-baseline gap-2.5 rounded-lg px-3 py-2 text-sm leading-snug transition-colors',
                    active === s.id ? 'bg-blue/10 font-semibold text-blue' : 'text-sub hover:bg-cream hover:text-ink',
                  )}
                >
                  <span className="w-4 shrink-0 text-right font-mono text-xs tabular-nums opacity-60">{s.num ?? ''}</span>
                  <span>{s.label}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <article className="min-w-0 max-w-3xl pb-24 text-[15px]">
          <Markdown remarkPlugins={[remarkGfm]} disallowedElements={['img']} components={md}>{doc.body}</Markdown>
        </article>
      </div>
    </>
  );
}
