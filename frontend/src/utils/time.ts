const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [['day', 86_400], ['hour', 3_600], ['minute', 60]];
const rtf = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });

/** "3 phút trước", "hôm qua". Dưới một phút trả về "vừa xong" under a minute. */
export function timeAgo(iso: string, now = Date.now()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000);
  for (const [unit, secs] of UNITS) if (Math.abs(s) >= secs) return rtf.format(Math.round(s / secs), unit);
  return 'vừa xong';
}
