import { OWASP_NAME } from '@/constants/owasp';

/** Small OWASP id chips; each carries the item name as a tooltip. */
export default function OwaspTags({ ids }: { ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {ids.map((id) => (
        <span key={id} title={OWASP_NAME[id] ?? id} className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sub">
          {id}
        </span>
      ))}
    </span>
  );
}
