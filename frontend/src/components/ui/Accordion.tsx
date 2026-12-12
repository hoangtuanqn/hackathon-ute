import { useState } from 'react';
import { cn } from '@/lib/utils';
import Reveal from './Reveal';

export interface AccordionItem { question: string; answer: string }

export default function Accordion({ items }: { items: readonly AccordionItem[] }) {
  const [open, setOpen] = useState(0);
  return (
    <div className="space-y-3">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <Reveal key={item.question} delay={i} className={cn('rounded-xl border bg-paper transition-colors duration-300', isOpen ? 'border-blue/40' : 'border-line hover:border-ink/30')}>
            <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)} className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left text-base font-semibold sm:text-[17px]">
              {item.question}
              <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full text-lg transition duration-300', isOpen ? 'rotate-45 bg-blue text-white' : 'bg-cream text-blue')}>+</span>
            </button>
            <div className={cn('grid transition-[grid-template-rows] duration-300 ease-out', isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
              <div className="overflow-hidden"><p className="px-6 pb-5 text-[15px] leading-relaxed text-sub">{item.answer}</p></div>
            </div>
          </Reveal>
        );
      })}
    </div>
  );
}
