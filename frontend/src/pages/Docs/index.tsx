import { isValidElement, useRef, useState, type ReactNode } from 'react';
import Markdown, { type Components } from 'react-markdown';
import { Link, useSearchParams } from 'react-router';
import remarkGfm from 'remark-gfm';
import CopyButton from '@/components/ui/CopyButton';
import PageHeader from '@/components/ui/PageHeader';
import { useScrollSpy } from '@/hooks/useScrollSpy';
import { cn } from '@/lib/utils';
import apiGuide from '../../../../docs/api-reference.vi.md?raw';
import libraryGuide from '../../../../docs/shield-guide.vi.md?raw';
import { parseGuide, type Example } from './parseGuide';

// The page renders the repo's own docs files, so the docs and the UI cannot drift apart.
const text = (n: ReactNode): string =>
  Array.isArray(n) ? n.map(text).join('') : typeof n === 'string' || typeof n === 'number' ? String(n) : isValidElement<{ children?: ReactNode }>(n) ? text(n.props.children) : '';
// accents are folded so Vietnamese headings still give readable, unique ids
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const load = (guide: string) => {
  // a link from one docs file to the other becomes a tab switch
  const sections = parseGuide(guide.replaceAll('](api-reference.vi.md)', '](?tab=api)')).map((x) => ({ ...x, id: slug(x.title) }));
  return { sections, ids: sections.map((x) => x.id) };
};
type Section = ReturnType<typeof load>['sections'][number];
const TABS = {
  api: { label: 'HTTP API', subtitle: 'Gọi BitHawk qua API: xác thực, endpoint, lỗi và giới hạn.', ...load(apiGuide) },
  library: { label: 'Thư viện', subtitle: 'Cài @bithawk/shield và chạy Shield ngay trong ứng dụng của bạn.', ...load(libraryGuide) },
};
type TabId = keyof typeof TABS;

// taken from the guide, so the version on the button is the one the guide installs
const install = /^npm i (https:\S+\.tgz)$/m.exec(libraryGuide);

function Method({ name }: { name: string }) {
  return <span className={cn('rounded-sm px-1 font-mono text-[10px] font-semibold leading-4', name === 'DELETE' ? 'bg-red/10 text-red' : 'bg-blue/10 text-blue')}>{name}</span>;
}

/** One code panel. Several examples that differ only by language become tabs. */
function CodePanel({ examples }: { examples: Example[] }) {
  const [tab, setTab] = useState(0);
  const current = examples[tab]!;
  return (
    <div className="overflow-hidden rounded-sm border border-ink2 bg-ink2">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 py-1.5 pr-2 pl-4 text-xs text-white/50">
        {examples.length > 1 ? (
          <div role="tablist" className="flex gap-1">
            {examples.map((e, i) => (
              <button key={e.tab} type="button" role="tab" aria-selected={i === tab} onClick={() => setTab(i)} className={cn('rounded-sm px-2 py-0.5 font-medium transition-colors', i === tab ? 'bg-white/15 text-white' : 'hover:text-white')}>{e.tab}</button>
            ))}
          </div>
        ) : (
          <span className="font-mono uppercase tracking-wide">{current.lang}</span>
        )}
        <CopyButton key={current.code} text={current.code} />
      </div>
      <pre className={cn('overflow-x-auto p-4 font-mono text-[13px] leading-6 text-slate-100', current.lang === 'json' && 'whitespace-pre-wrap [overflow-wrap:anywhere]')}>{current.code}</pre>
    </div>
  );
}

function Prose({ children }: { children: string }) {
  return <Markdown remarkPlugins={[remarkGfm]} disallowedElements={['img']} components={md}>{children}</Markdown>;
}

const PARAMS = cn(
  'block w-full text-left text-sm [&_thead]:hidden [&_tbody]:block',
  '[&_tr]:flex [&_tr]:flex-wrap [&_tr]:items-baseline [&_tr]:gap-x-3 [&_tr]:border-t [&_tr]:border-line [&_tr]:px-3 [&_tr]:py-3 [&_tr:first-child]:border-t-0',
  '[&_td]:border-0 [&_td]:p-0 [&_td:nth-child(2)]:text-xs [&_td:nth-child(3)]:text-xs [&_td:nth-child(3)]:before:content-["bắt_buộc:_"] [&_td:nth-child(4)]:mt-1 [&_td:nth-child(4)]:basis-full',
);

const md: Components = {
  h3: ({ children }) => <h3 id={slug(text(children))} className="mt-6 scroll-mt-24 text-sm font-semibold text-ink">{children}</h3>,
  p: ({ children }) => <p className="mt-4 leading-7 text-ink/80">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
  ul: ({ children }) => <ul className="mt-4 list-disc space-y-2 pl-6 leading-7 text-ink/80 marker:text-blue/60">{children}</ul>,
  ol: ({ children }) => <ol className="mt-4 list-decimal space-y-2 pl-6 leading-7 text-ink/80 marker:font-semibold marker:text-blue">{children}</ol>,
  a: ({ href = '', children }) => {
    const style = 'font-medium text-blue underline decoration-blue/30 underline-offset-2 hover:decoration-blue';
    return href.startsWith('?') ? <Link to={href} className={style}>{children}</Link> : <a href={href} className={style}>{children}</a>;
  },
  code: ({ children }) => {
    const endpoint = /^(GET|POST|PATCH|PUT|DELETE) (\/\S+)$/.exec(text(children));
    return endpoint ? (
      <span className="inline-flex items-center gap-2 rounded-sm border border-line bg-paper px-2 py-0.5 font-mono text-[13px] text-ink [overflow-wrap:anywhere]"><Method name={endpoint[1]!} />{endpoint[2]}</span>
    ) : (
      <code className="rounded-sm border border-line bg-cream px-1 py-0.5 font-mono text-[13px] text-ink [overflow-wrap:anywhere]">{children}</code>
    );
  },
  table: ({ children }) => (text(children).trimStart().startsWith('Field') ? (
    // request fields read as a list: a four-column table is unreadable next to the code
    <div className="mt-5 overflow-hidden rounded-sm border border-line bg-paper">
      <table className={PARAMS}>{children}</table>
    </div>
  ) : (
    <div className="mt-5 overflow-x-auto rounded-sm border border-line bg-paper">
      <table className="w-full border-collapse text-left text-sm [&_td:first-child_code]:whitespace-nowrap">{children}</table>
    </div>
  )),
  th: ({ children }) => <th className="whitespace-nowrap bg-cream px-4 py-2.5 text-xs font-semibold text-sub">{children}</th>,
  td: ({ children }) => <td className="border-t border-line px-4 py-3 align-top leading-6 text-ink/80">{children}</td>,
  blockquote: ({ children }) => <blockquote className="mt-5 rounded-r-sm border-l-4 border-blue/50 bg-blue/[.04] px-4 py-3 text-sub [&>p]:mt-0">{children}</blockquote>,
};

function TocLinks({ sections, active, onPick }: { sections: Section[]; active: string; onPick?: () => void }) {
  return (
    <ul>
      {sections.map((x) => (
        <li key={x.id}>
          <a
            href={`#${x.id}`}
            onClick={onPick}
            aria-current={active === x.id ? 'true' : undefined}
            className={cn('flex items-center justify-between gap-2 border-l-2 py-1.5 pr-1 pl-3 text-[13px] leading-snug transition-colors', active === x.id ? 'border-blue font-semibold text-blue' : 'border-line text-sub hover:text-ink')}
          >
            <span>{x.label}</span>
            {x.method && <Method name={x.method} />}
          </a>
        </li>
      ))}
    </ul>
  );
}

export default function Docs() {
  const [params, setParams] = useSearchParams();
  const tab: TabId = params.get('tab') === 'library' ? 'library' : 'api';
  const { sections, ids, subtitle } = TABS[tab];
  const active = useScrollSpy(ids);
  const tocRef = useRef<HTMLDetailsElement>(null);
  return (
    <>
      <PageHeader title="Tài liệu" subtitle={subtitle} />
      <div role="tablist" className="mb-6 flex gap-1 border-b border-line">
        {(Object.keys(TABS) as TabId[]).map((id) => (
          <button key={id} type="button" role="tab" aria-selected={id === tab} onClick={() => setParams({ tab: id })} className={cn('-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition-colors', id === tab ? 'border-blue text-blue' : 'border-transparent text-sub hover:text-ink')}>{TABS[id].label}</button>
        ))}
      </div>
      {tab === 'library' && install && (
        <div className="mb-6 rounded-sm border border-line bg-paper p-4">
          <p className="text-sm font-semibold text-ink">Cài đặt (Node 20 trở lên)</p>
          <div className="mt-3"><CodePanel examples={[{ lang: 'bash', code: install[0], tab: '' }]} /></div>
          <a href={install[1]} className="mt-3 inline-block text-sm font-semibold text-blue hover:underline">Tải file .tgz</a>
        </div>
      )}
      <details ref={tocRef} className="mb-6 rounded-sm border border-line bg-paper lg:hidden">
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-ink">Mục lục ({sections.length} mục)</summary>
        <div className="border-t border-line p-3"><TocLinks sections={sections} active={active} onPick={() => { if (tocRef.current) tocRef.current.open = false; }} /></div>
      </details>
      <div className="grid items-start gap-8 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="Trong trang này" className="hidden max-h-[calc(100vh-3rem)] overflow-y-auto lg:sticky lg:top-6 lg:block">
          <TocLinks sections={sections} active={active} />
        </nav>
        <article className="min-w-0 pb-24 text-sm">
          {sections.map((x) => (
            <section key={x.id} id={x.id} aria-labelledby={`${x.id}-h`} className="scroll-mt-20 border-t border-line py-8 first:border-t-0 first:pt-0">
              <h2 id={`${x.id}-h`} className="text-lg font-semibold tracking-[-0.01em] text-ink">{x.label}</h2>
              <div className={cn(x.blocks.length > 0 && 'grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]')}>
                <div className="min-w-0 max-w-3xl"><Prose>{x.prose}</Prose></div>
                {x.blocks.length > 0 && (
                  <div className="min-w-0 space-y-4 2xl:sticky 2xl:top-6 2xl:self-start">
                    {x.blocks.map((block, i) => (
                      <div key={i} className="[&>div>p]:mt-0 [&>div>p]:mb-1.5 [&>div>p]:text-xs [&>div>p]:leading-5 [&>div>p]:text-sub">
                        {block.caption && <div><Prose>{block.caption}</Prose></div>}
                        <CodePanel examples={block.examples} />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
