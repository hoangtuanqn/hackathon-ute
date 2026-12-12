import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export default function Card({ title, action, className, children }: { title?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('rounded-2xl border border-line bg-paper p-5 shadow-[0_1px_2px_rgb(15_23_42/.04),0_8px_24px_-16px_rgb(15_23_42/.16)]', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="text-[15px] font-semibold text-ink">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
