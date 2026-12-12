import { Link } from 'react-router';
import { OWASP_BY_ID } from '@/constants/owasp';

/** Small OWASP id chips; each deep-links to its item on /coverage and carries the item name as a tooltip. */
export default function OwaspTags({ ids }: { ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {ids.map((id) => (
        <Link
          key={id}
          to={`/coverage#${id}`}
          title={OWASP_BY_ID[id]?.name ?? id}
          className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sub transition-colors hover:bg-ink/10 hover:text-ink focus-visible:outline-2 focus-visible:outline-blue"
        >
          {id}
        </Link>
      ))}
    </span>
  );
}
