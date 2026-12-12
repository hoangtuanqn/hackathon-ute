import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { cn } from '@/lib/utils';

type Variant = 'primary' | 'outline' | 'light' | 'ghostDark';

const variants: Record<Variant, string> = {
  primary: 'bg-ink text-cream hover:bg-blue',
  outline: 'border border-ink/25 hover:border-ink hover:bg-paper',
  light: 'bg-cream text-ink hover:bg-white',
  ghostDark: 'border border-white/30 text-cream hover:bg-white/10',
};

interface ButtonProps {
  variant?: Variant;
  size?: 'md' | 'lg' | 'block';
  href?: string;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

const sizes = { md: 'h-10 px-5 text-[15px]', lg: 'h-12 px-8 text-base', block: 'h-11 w-full text-[15px]' };

export default function Button({ variant = 'primary', size = 'lg', href, to, onClick, disabled, className, children }: ButtonProps) {
  const cls = cn(
    'group inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-300 hover:shadow-lg hover:shadow-ink/15 active:scale-95',
    variants[variant],
    sizes[size],
    className,
  );
  if (to) {
    return <Link data-btn={variant} to={to} onClick={onClick} className={cls}>{children}</Link>;
  }
  return href ? (
    <a data-btn={variant} href={href} onClick={onClick} className={cls}>{children}</a>
  ) : (
    <button data-btn={variant} type="button" onClick={onClick} disabled={disabled} className={cn(cls, 'disabled:pointer-events-none disabled:opacity-50')}>{children}</button>
  );
}
