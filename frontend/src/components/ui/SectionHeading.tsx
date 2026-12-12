import { cn } from '@/lib/utils';
import Reveal from './Reveal';

interface SectionHeadingProps {
  label: string;
  title: string;
  description?: string;
  center?: boolean;
  dark?: boolean;
}

export default function SectionHeading({ label, title, description, center, dark }: SectionHeadingProps) {
  return (
    <Reveal className={cn(center && 'text-center')}>
      <p className={cn('font-mono text-[13px] font-medium uppercase tracking-[.14em]', dark ? 'text-sky' : 'text-blue')}>{label}</p>
      <h2 className={cn('mt-4 font-display text-3xl font-semibold leading-[1.18] tracking-[-0.02em] sm:text-[2.6rem]', center ? 'mx-auto max-w-3xl' : 'max-w-3xl')}>{title}</h2>
      {description && <p className={cn('mt-4 max-w-xl text-base leading-relaxed sm:text-[17px]', dark ? 'text-white/65' : 'text-sub', center && 'mx-auto')}>{description}</p>}
    </Reveal>
  );
}
