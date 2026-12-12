import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import PageHeader from '@/components/ui/PageHeader';
import guide from '../../../../docs/shield-guide.md?raw';

// The page renders the repo's own docs file, so the docs and the UI cannot drift apart.
const slug = (children: React.ReactNode) => String(children).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const md: Components = {
  h1: () => null, // the page header already shows the title
  h2: ({ children }) => <h2 id={slug(children)} className="mt-10 scroll-mt-20 border-b border-line pb-2 text-xl font-semibold text-ink">{children}</h2>,
  h3: ({ children }) => <h3 id={slug(children)} className="mt-6 scroll-mt-20 text-base font-semibold text-ink">{children}</h3>,
  p: ({ children }) => <p className="mt-3 leading-7 text-ink/85">{children}</p>,
  ul: ({ children }) => <ul className="mt-3 list-disc space-y-1.5 pl-6 text-ink/85">{children}</ul>,
  ol: ({ children }) => <ol className="mt-3 list-decimal space-y-1.5 pl-6 text-ink/85">{children}</ol>,
  a: ({ href, children }) => <a href={href} className="font-medium text-blue hover:underline">{children}</a>,
  pre: ({ children }) => <pre className="mt-4 overflow-x-auto rounded-xl bg-ink p-4 text-[13px] leading-6 text-cream">{children}</pre>,
  code: ({ className, children }) => (className ? <code className={className}>{children}</code> : <code className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-[13px] text-ink">{children}</code>),
  table: ({ children }) => <div className="mt-4 overflow-x-auto rounded-xl border border-line"><table className="w-full text-left text-sm">{children}</table></div>,
  th: ({ children }) => <th className="bg-paper px-3 py-2 font-semibold text-ink">{children}</th>,
  td: ({ children }) => <td className="border-t border-line px-3 py-2 align-top text-ink/85">{children}</td>,
  blockquote: ({ children }) => <blockquote className="mt-4 border-l-4 border-blue/40 pl-4 text-sub">{children}</blockquote>,
};

const toc = [...guide.matchAll(/^## (.+)$/gm)].map((m) => m[1]!);

export default function Docs() {
  return (
    <>
      <PageHeader title="Documentation" subtitle="How to protect an AI agent with BitHawk Shield." />
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label="On this page" className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-sub">On this page</p>
          <ul className="space-y-1 text-sm">
            {toc.map((t) => <li key={t}><a href={`#${slug(t)}`} className="text-sub hover:text-ink">{t}</a></li>)}
          </ul>
        </nav>
        <article className="min-w-0 max-w-3xl pb-16 text-[15px]"><Markdown remarkPlugins={[remarkGfm]} components={md}>{guide}</Markdown></article>
      </div>
    </>
  );
}
