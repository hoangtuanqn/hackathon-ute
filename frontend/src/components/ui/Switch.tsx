import { cn } from '@/lib/utils';

export default function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-blue' : 'bg-ink/30')}
    >
      <span className={cn('absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white transition-transform', checked && 'translate-x-5')} />
    </button>
  );
}
