import type { ReactNode } from 'react';

export default function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-semibold leading-snug tracking-[-0.01em] text-ink sm:text-[1.75rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-sm leading-relaxed text-sub">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
