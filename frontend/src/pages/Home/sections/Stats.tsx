import CountUp from '@/components/ui/CountUp';
import { MARQUEE_TERMS } from '@/constants/landing';

const marquee = [...MARQUEE_TERMS, ...MARQUEE_TERMS];

export default function Stats() {
  return (
    <>
      <div className="mt-16 overflow-hidden border-y border-line bg-paper py-4 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]" aria-label="Threats covered">
        <div className="flex w-max animate-marquee gap-12 font-mono text-[13px] font-medium uppercase tracking-[.16em] text-sub hover:[animation-play-state:paused]">
          {marquee.map((t, i) => (
            <span key={i} className="flex items-center gap-12">{t}<i className="h-1 w-1 rounded-full bg-blue/60" /></span>
          ))}
        </div>
      </div>
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-y-8 px-6 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-line">
          {[
            [<>&lt; 10ms</>, 'Target added latency per inspection'],
            [<>1 line</>, 'Change to your base URL to deploy'],
            [<><CountUp end={6} /> layers</>, 'Of control in a single gateway'],
            [<><CountUp end={100} />%</>, 'Of decisions come with a stated reason'],
          ].map(([value, caption], i) => (
            <div key={i} className="lg:px-8 lg:first:pl-0 lg:last:pr-0">
              <p className="font-display text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">{value}</p>
              <p className="mt-2 text-[15px] text-sub">{caption}</p>
            </div>
          ))}
        </div>
        <p className="mx-auto max-w-6xl px-6 pb-5 text-[13px] text-sub">Figures are design targets and will be replaced with measured results.</p>
      </section>
    </>
  );
}
