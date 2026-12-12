import Button from '@/components/ui/Button';
import LiveConsole from './LiveConsole';

export default function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      <div className="relative mx-auto max-w-6xl px-6 pb-8 pt-16 text-center lg:pt-24">
        <h1 style={{ animationDelay: '0s' }} className="animate-rise mx-auto max-w-4xl text-balance font-display text-4xl font-bold leading-[1.08] tracking-[-0.03em] sm:text-6xl lg:text-[4.5rem]">
          Stop attacks on your APIs and AI agents <em className="not-italic text-blue">at the gate.</em>
        </h1>
        <p style={{ animationDelay: '.08s' }} className="animate-rise mx-auto mt-8 max-w-2xl text-lg leading-relaxed text-sub sm:text-[1.1875rem]">
          BitHawk inspects every request and every tool call before it executes. It blocks broken access, prompt injection and data exfiltration, and records a plain-language reason for each decision.
        </p>
        <div style={{ animationDelay: '.16s' }} className="animate-rise mt-10 flex flex-wrap justify-center gap-3">
          <Button href="#cta">
            Start for free
            <svg className="h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </Button>
          <Button variant="outline" href="#demo">Watch the demo</Button>
        </div>
        <LiveConsole />
      </div>
    </section>
  );
}
