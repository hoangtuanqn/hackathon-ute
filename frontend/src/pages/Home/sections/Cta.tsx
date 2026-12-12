import Button from '@/components/ui/Button';
import Reveal from '@/components/ui/Reveal';

export default function Cta() {
  return (
    <section id="cta" className="px-6 pb-24">
      <Reveal className="mx-auto max-w-6xl rounded-3xl bg-ink px-8 py-20 text-center text-cream antialiased">
        <h2 className="mx-auto max-w-3xl font-display text-3xl font-semibold leading-[1.25] tracking-[-0.01em] sm:text-5xl">
          Đổi một base URL. <em className="not-italic text-sky">Quan sát trước, chặn sau.</em>
        </h2>
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Button variant="light" to="/login">Dùng thử miễn phí</Button>
          <Button variant="ghostDark" href="#demo">Thử demo trực tiếp</Button>
        </div>
      </Reveal>
    </section>
  );
}
