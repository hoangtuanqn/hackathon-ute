import Accordion from '@/components/ui/Accordion';
import { FAQS } from '@/constants/landing';

export default function Faq() {
  return (
    <section id="faq" className="mx-auto max-w-3xl px-6 py-24">
      <h2 className="text-center font-display text-3xl font-semibold tracking-[-0.02em] sm:text-4xl">Frequently asked questions</h2>
      <div className="mt-12"><Accordion items={FAQS} /></div>
    </section>
  );
}
