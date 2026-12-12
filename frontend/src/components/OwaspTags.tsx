import { Link } from 'react-router';
import { OWASP_BY_ID } from '@/constants/owasp';

/** Small OWASP id chips; each links to the coverage page and carries the item name as a tooltip. */
export default function OwaspTags({ ids }: { ids: string[] }) {
  return (
    <span className="inline-flex flex-wrap gap-1">
      {ids.map((id) => (
        <Link key={id} to="/coverage" title={OWASP_BY_ID[id]?.name ?? id} className="rounded bg-ink/5 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-sub hover:bg-ink/10">
          {id}
        </Link>
      ))}
    </span>
  );
}
