import GrowBar from '@/components/ui/GrowBar';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { BLOCK_REASONS } from '@/constants/landing';
import { useInView } from '@/hooks/useInView';
import { useReducedMotion } from '@/hooks/useReducedMotion';

const LINE = 'M0 150 50 140 100 155 150 120 200 130 250 95 300 110 350 40 400 70 450 100 500 60 550 85 600 70';

function BlockedChart() {
  const reduce = useReducedMotion();
  const [ref, inView] = useInView<SVGSVGElement>(0.3);
  const drawn = reduce || inView;
  return (
    <svg ref={ref} viewBox="0 0 600 200" className="mt-5 h-52 w-full" role="img" aria-label="Chart of blocked requests per hour">
      <g stroke="#DCD5C6"><path d="M0 40H600M0 90H600M0 140H600M0 190H600" /></g>
      <path d={LINE} pathLength={1} fill="none" stroke="#2640C8" strokeWidth="2.5" strokeLinejoin="round" style={{ strokeDasharray: 1, strokeDashoffset: drawn ? 0 : 1, transition: 'stroke-dashoffset 1.6s ease-out' }} />
      <g style={{ opacity: drawn ? 1 : 0, transition: 'opacity .4s 1.3s' }}>
        <circle cx="350" cy="40" r="6" fill="#C8321F" />
        <text x="364" y="30" fontSize="12" fontFamily="JetBrains Mono" fill="#C8321F">attack wave 03:00</text>
      </g>
    </svg>
  );
}

export default function Observability() {
  return (
    <section className="border-t border-line bg-paper py-24">
      <div className="mx-auto max-w-6xl px-6">
        <SectionHeading label="§ 06 — Observability" title="Know what happened, and why" />
        <div className="mt-12 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Reveal as="figure" className="rounded-3xl border border-line bg-cream p-7">
            <div className="flex items-center justify-between"><p className="font-semibold">Blocked requests per hour</p><span className="font-mono text-xs text-sub">last 24 h</span></div>
            <BlockedChart />
            <figcaption className="mt-2 font-mono text-xs text-sub">Fig. 2 — Simulated data.</figcaption>
          </Reveal>
          <Reveal delay={1} className="rounded-3xl border border-line bg-cream p-7">
            <p className="font-semibold">Block reasons</p>
            <ul className="mt-6 space-y-5 text-sm">
              {BLOCK_REASONS.map((r, i) => (
                <li key={r.label}>
                  <div className="flex justify-between"><span>{r.label}</span><span className="font-mono text-sub">{r.pct}%</span></div>
                  <div className="mt-2 h-2 rounded-full bg-line"><GrowBar axis="width" value={r.pct} delay={i * 90} className="h-full rounded-full bg-blue" /></div>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
