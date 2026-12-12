import { useState } from 'react';
import GrowBar from '@/components/ui/GrowBar';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { BLOCK_REASONS } from '@/constants/landing';
import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';

interface ChartPoint {
  x: number;
  y: number;
  time: string;
  count: number;
  spike?: boolean;
}

const POINTS: readonly ChartPoint[] = [
  { x: 0, y: 150, time: '00:00', count: 24 },
  { x: 50, y: 140, time: '02:00', count: 31 },
  { x: 100, y: 155, time: '04:00', count: 19 },
  { x: 150, y: 120, time: '06:00', count: 48 },
  { x: 200, y: 130, time: '08:00', count: 39 },
  { x: 250, y: 95, time: '10:00', count: 72 },
  { x: 300, y: 110, time: '12:00', count: 58 },
  { x: 350, y: 40, time: '14:00', count: 142, spike: true },
  { x: 400, y: 70, time: '16:00', count: 104 },
  { x: 450, y: 100, time: '18:00', count: 68 },
  { x: 500, y: 60, time: '20:00', count: 115 },
  { x: 550, y: 85, time: '22:00', count: 84 },
  { x: 600, y: 70, time: '24:00', count: 96 },
];

const LINE = POINTS.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ');
const AREA = `${LINE} L600 190 L0 190 Z`;
const X_TICKS = POINTS.filter((_, i) => i % 3 === 0);

function BlockedChart({ onSelect, activeIndex }: { onSelect: (i: number | null) => void; activeIndex: number | null }) {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<SVGSVGElement>(0.3);
  const drawn = reduce || inView;
  const active = activeIndex !== null ? POINTS[activeIndex] : null;

  return (
    <svg
      ref={ref}
      viewBox="0 0 600 220"
      className="mt-5 h-56 w-full select-none"
      role="img"
      aria-label="Biểu đồ số yêu cầu bị chặn theo giờ"
      onMouseLeave={() => onSelect(null)}
    >
      <defs>
        <linearGradient id="blockedAreaFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2640C8" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#2640C8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g stroke="#E2E8F0">
        <path d="M0 40H600M0 90H600M0 140H600M0 190H600" />
      </g>
      <path d={AREA} fill="url(#blockedAreaFill)" style={{ opacity: drawn ? 1 : 0, transition: 'opacity .8s .5s ease-out' }} />
      <path d={LINE} pathLength={1} fill="none" stroke="#2640C8" strokeWidth="2.5" strokeLinejoin="round" style={{ strokeDasharray: 1, strokeDashoffset: drawn ? 0 : 1, transition: 'stroke-dashoffset 1.4s ease-out' }} />
      {active && (
        <line x1={active.x} y1={active.y} x2={active.x} y2="190" stroke={active.spike ? '#DC2626' : '#2640C8'} strokeDasharray="3 3" strokeOpacity="0.55" />
      )}
      <g style={{ opacity: drawn ? 1 : 0, transition: 'opacity .4s 1s' }}>
        <circle cx="350" cy="40" r="6" fill="#DC2626" />
        <text x="364" y="30" fontSize="13" fontFamily="JetBrains Mono" fill="#DC2626">đợt tấn công 14:00</text>
      </g>
      {POINTS.map((p, i) => {
        const isHot = activeIndex === i;
        return (
          <g key={p.time} onMouseEnter={() => onSelect(i)} className="cursor-pointer">
            <rect x={Math.max(0, p.x - 24)} y="0" width="48" height="195" fill="transparent" />
            <circle
              cx={p.x}
              cy={p.y}
              r={isHot ? 5.5 : 3}
              fill={p.spike ? '#DC2626' : '#2640C8'}
              fillOpacity={isHot || p.spike ? 1 : 0}
              stroke="#FFFFFF"
              strokeWidth={isHot ? 2 : 0}
            />
          </g>
        );
      })}
      <g fontSize="12" fontFamily="JetBrains Mono" fill="#52525B">
        {X_TICKS.map((p, i) => (
          <text
            key={p.time}
            x={p.x}
            y="212"
            textAnchor={i === 0 ? 'start' : i === X_TICKS.length - 1 ? 'end' : 'middle'}
          >
            {p.time}
          </text>
        ))}
      </g>
    </svg>
  );
}

export default function Observability() {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const active = activeIndex !== null ? POINTS[activeIndex] : null;

  return (
    <section id="observability" className="border-t border-line bg-paper py-24">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading label="§ 06 — Giám sát & Audit" title="Biết rõ chuyện gì đã xảy ra, và vì sao" />
        <div className="mt-12 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Reveal as="figure" className="rounded-3xl border border-line bg-cream p-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-semibold">Số yêu cầu bị chặn theo giờ</p>
              <span className="font-mono text-[13px] tabular-nums text-sub">
                {active ? (
                  <span className={active.spike ? 'font-semibold text-red' : 'font-semibold text-blue'}>
                    {active.time} · {active.count} bị chặn
                  </span>
                ) : (
                  '24 giờ qua · di chuột xem chi tiết'
                )}
              </span>
            </div>
            <BlockedChart activeIndex={activeIndex} onSelect={setActiveIndex} />
            <figcaption className="mt-2 font-mono text-[13px] text-sub">Hình 2 — Dữ liệu mô phỏng.</figcaption>
          </Reveal>
          <Reveal delay={1} className="rounded-3xl border border-line bg-cream p-7">
            <p className="font-display text-base font-semibold">Lý do bị chặn</p>
            <ul className="mt-6 space-y-5 text-[15px]">
              {BLOCK_REASONS.map((r, i) => (
                <li key={r.label}>
                  <div className="flex justify-between"><span>{r.label}</span><span className="font-mono tabular-nums text-sub">{r.pct}%</span></div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-line"><GrowBar axis="width" value={r.pct} delay={i * 90} className="h-full rounded-full bg-blue" /></div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
