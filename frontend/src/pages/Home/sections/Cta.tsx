import Button from '@/components/ui/Button';
import Reveal from '@/components/ui/Reveal';

export default function Cta() {
  return (
    <section id="cta" className="px-6 pb-24">
      <Reveal className="mx-auto max-w-6xl rounded-3xl bg-ink px-8 py-20 text-center text-cream">
        <h2 className="mx-auto max-w-3xl font-serif text-4xl font-medium leading-tight tracking-tight sm:text-6xl">
          Change one base URL. <em className="text-sky">Observe first, block later.</em>
        </h2>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button variant="light" href="/login">Start for free</Button>
          <Button variant="ghostDark" href="#policy">View policy config</Button>
        </div>
      </Reveal>
    </section>
  );
}
