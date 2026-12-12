/** Ranked horizontal bars, one hue, largest first. The figure sits beside the name, so the bar needs no label. */
export default function RankedBars({ rows, empty }: { rows: [string, number][]; empty: string }) {
  if (!rows.length) return <p className="text-sm text-sub">{empty}</p>;
  const max = Math.max(...rows.map(([, n]) => n));
  return (
    <ul className="space-y-3">
      {[...rows].sort((a, b) => b[1] - a[1]).map(([name, n]) => (
        <li key={name}>
          <div className="flex items-baseline justify-between text-sm"><span className="font-mono text-xs text-ink">{name}</span><span className="tabular-nums text-sub">{n.toLocaleString('vi-VN')}</span></div>
          <div className="mt-1 h-1.5 rounded-full bg-ink/10"><div className="h-full rounded-full bg-blue" style={{ width: `${(n / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
