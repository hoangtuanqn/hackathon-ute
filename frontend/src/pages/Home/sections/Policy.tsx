import { useState } from 'react';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { POLICY_YAML, QUICKSTART } from '@/constants/landing';
import { cn } from '@/lib/utils';

const TABS = [
  { id: 'policy', file: 'bithawk.policy.yaml', code: POLICY_YAML },
  { id: 'quickstart', file: 'quickstart.sh', code: QUICKSTART },
] as const;

function Line({ text }: { text: string }) {
  if (text.startsWith('#')) return <span className="text-white/30">{text}</span>;
  if (text.startsWith('+ ')) return <span className="text-sky">{text}</span>;
  if (text.startsWith('- ')) return <span className="text-coral">{text}</span>;
  const kv = /^(\s*(?:- )?)([\w]+:)(.*)$/.exec(text);
  if (!kv) return <>{text}</>;
  const value = kv[3].trim();
  return <>{kv[1]}<span className="text-sky">{kv[2]}</span><span className={value === 'block' || value === 'ask_human' ? 'text-coral' : undefined}>{kv[3]}</span></>;
}

export default function Policy() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('policy');
  const [copied, setCopied] = useState(false);
  const current = TABS.find((t) => t.id === tab) ?? TABS[0];

  const copy = async () => {
    try { await navigator.clipboard.writeText(current.code); } catch { /* clipboard unavailable */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <section id="policy" className="border-y border-line bg-paper py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-6 lg:grid-cols-2">
        <div>
          <SectionHeading label="§ 08 — Policy as Code" title="Chính sách nằm trên Git và phát hành qua Pull Request" />
          <p className="mt-5 max-w-md text-lg text-sub">Quy tắc chạy tất định và không phụ thuộc vào việc mô hình AI có bị đánh lừa hay không. Thử nghiệm bằng Monitor mode trước khi bật chặn thật.</p>
        </div>
        <Reveal delay={1} className="overflow-hidden rounded-2xl bg-ink text-cream">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2.5">
            <div className="flex gap-1" role="tablist">
              {TABS.map((t) => (
                <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cn('h-9 rounded-lg px-3 font-mono text-[13px] transition-colors', tab === t.id ? 'bg-white/10 text-cream' : 'text-white/55 hover:text-white/85')}>{t.file}</button>
              ))}
            </div>
            <button type="button" onClick={copy} className="flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium text-white/65 transition-[color,background-color,transform] hover:bg-white/10 hover:text-cream active:scale-95">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
              {copied ? 'Đã sao chép' : 'Sao chép'}
            </button>
          </div>
          <pre className="min-h-[29.5rem] overflow-x-auto p-6 font-mono text-sm leading-7 text-cream/85">
            {current.code.split('\n').map((line, i) => <div key={i}><Line text={line} />{'\u200b'}</div>)}
          </pre>
        </Reveal>
      </div>
    </section>
  );
}
