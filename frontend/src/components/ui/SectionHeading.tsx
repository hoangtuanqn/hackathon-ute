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
      <p className={cn('font-mono text-xs uppercase tracking-[.18em]', dark ? 'text-sky' : 'text-blue')}>{label}</p>
      <h2 className={cn('mt-4 font-serif text-4xl font-medium leading-tight tracking-tight sm:text-5xl', center ? 'mx-auto max-w-3xl' : 'max-w-3xl')}>{title}</h2>
      {description && <p className={cn('mt-4 max-w-xl', dark ? 'text-white/60' : 'text-sub', center && 'mx-auto')}>{description}</p>}
    </Reveal>
  );
}
