import GrowBar from '@/components/ui/GrowBar';

/** Ranked horizontal bars, one hue, largest first. The figure sits beside the name, so the bar needs no label. */
export default function RankedBars({ rows, empty }: { rows: [string, number][]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-sub">{empty}</p>;
  const max = Math.max(...rows.map(([, n]) => n));
  return (
    <ul className="space-y-4">
      {[...rows].sort((a, b) => b[1] - a[1]).map(([name, n]) => (
        <li key={name}>
          <div className="flex items-baseline justify-between text-sm"><span className="font-mono text-xs font-semibold text-ink">{name}</span><span className="font-bold tabular-nums text-ink">{n.toLocaleString('vi-VN')}</span></div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-blue/8"><GrowBar axis="width" value={(n / max) * 100} className="rounded-full bg-gradient-to-r from-blue to-sky" /></div>
        </li>
      ))}
    </ul>
  );
}
