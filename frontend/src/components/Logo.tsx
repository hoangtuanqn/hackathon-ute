import lockup from '@/assets/logo-lockup.svg';
import { cn } from '@/lib/utils';

export default function Logo({ className }: { className?: string }) {
  return <img src={lockup} alt="BitHawk" className={cn('h-10 w-auto', className)} />;
}
