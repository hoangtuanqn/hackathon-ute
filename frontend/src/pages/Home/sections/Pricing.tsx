import { useState } from 'react';
import Button from '@/components/ui/Button';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { PLANS } from '@/constants/landing';
import { cn } from '@/lib/utils';

export default function Pricing() {
  const [annual, setAnnual] = useState(false);
  return (
    <section id="pricing" className="border-t border-line bg-paper py-24">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading center label="§ 10 — Bảng giá" title="Bắt đầu miễn phí, mở rộng khi cần" />
        <div className="mt-8 flex justify-center">
          <div className="relative inline-grid grid-cols-2 rounded-full border border-line bg-cream p-1 text-[15px] font-semibold" role="tablist">
            <span className={cn('absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-ink transition-transform duration-300 ease-out', annual && 'translate-x-full')} />
            <button role="tab" aria-selected={!annual} onClick={() => setAnnual(false)} className={cn('relative z-10 h-10 whitespace-nowrap rounded-full px-5 transition-colors duration-300 sm:px-6', annual ? 'text-sub' : 'text-cream')}>Theo tháng</button>
            <button role="tab" aria-selected={annual} onClick={() => setAnnual(true)} className={cn('relative z-10 h-10 whitespace-nowrap rounded-full px-5 transition-colors duration-300 sm:px-6', annual ? 'text-cream' : 'text-sub')}>
              Theo năm <span className={cn('ml-1 rounded-full px-2 py-0.5 text-xs transition-colors duration-300', annual ? 'bg-sky/20 text-sky' : 'bg-blue/10 text-blue')}>-20%</span>
            </button>
          </div>
        </div>
        <div className="mt-12 grid items-stretch gap-5 md:grid-cols-3">
          {PLANS.map((p, i) => {
            const price = annual ? p.annual : p.monthly;
            return (
              <Reveal key={p.name} delay={i} className={cn('flex flex-col rounded-2xl p-8 transition-[transform,border-color,box-shadow,opacity] duration-300 hover:-translate-y-1', p.highlight ? 'bg-ink text-cream antialiased hover:shadow-[0_24px_50px_-24px_rgba(9,9,11,.45)]' : 'border border-line bg-cream shadow-[0_1px_2px_rgba(15,23,42,.04)] hover:border-blue/35')}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold">{p.name}</h3>
                  {p.highlight && <span className="whitespace-nowrap rounded-full bg-cream px-3 py-1 text-xs font-semibold text-ink">Phổ biến nhất</span>}
                </div>
                <p className="mt-4 font-display text-5xl font-semibold tracking-[-0.02em]">
                  {price === null ? 'Tùy chỉnh' : <><span key={String(annual)} className="inline-block animate-rise tabular-nums">${price}</span><span className={cn('font-sans text-base font-medium', p.highlight ? 'text-white/55' : 'text-sub')}> /tháng</span></>}
                </p>
                <ul className={cn('mt-7 flex-1 space-y-3 text-[15px]', p.highlight ? 'text-white/80' : 'text-sub')}>
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <svg className={cn('mt-0.5 h-4 w-4 shrink-0', p.highlight ? 'text-sky' : 'text-blue')} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="m5 12 5 5L20 7" />
                      </svg>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <Button
                  size="block"
                  variant={p.highlight ? 'light' : 'outline'}
                  to={price !== null ? '/login' : undefined}
                  href={price === null ? '#cta' : undefined}
                  className="mt-8"
                >
                  {p.cta}
                </Button>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-8 text-center text-[13px] text-sub">Bảng giá minh họa cho bản xem trước.</p>
      </div>
    </section>
  );
}
