import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { cn } from '@/lib/utils';

const steps = [
  { title: 'Định tuyến lưu lượng qua BitHawk', text: 'Trỏ Base URL của API hoặc LLM về Gateway. Không cần cài thêm SDK.' },
  { title: 'Quan sát ở Monitor mode', text: 'Xem BitHawk sẽ chặn những gì mà không ảnh hưởng người dùng, đồng thời đo tỷ lệ cảnh báo nhầm.' },
  { title: 'Chuyển sang Enforce mode', text: 'Chặn tự động, hỏi người duyệt và lưu Audit Log kèm lý do minh bạch.' },
];

export default function Rollout() {
  return (
    <section id="rollout" className="mx-auto max-w-6xl px-6 py-24">
      <SectionHeading label="§ 07 — Triển khai" title="Đưa vào vận hành mà không sửa code ứng dụng" />
      <ol className="mt-12 grid gap-5 md:grid-cols-3 md:gap-y-0">
        {steps.map((s, i) => {
          const last = i === steps.length - 1;
          return (
            <Reveal as="li" key={s.title} delay={i} className={cn('grid min-w-0 grid-cols-1 rounded-2xl p-8 transition-[transform,border-color,box-shadow,opacity] duration-300 hover:-translate-y-1 md:row-span-3 md:grid-rows-subgrid', last ? 'bg-ink text-cream antialiased' : 'border border-line bg-paper shadow-[0_1px_2px_rgba(15,23,42,.04)] hover:border-blue/35 hover:shadow-[0_18px_40px_-22px_rgba(15,23,42,.18)]')}>
              <span className={cn('font-display text-5xl font-semibold tracking-[-0.02em]', last ? 'text-sky' : 'text-blue/40')}>0{i + 1}</span>
              <h3 className="mt-4 font-display text-2xl font-semibold tracking-[-0.015em]">{s.title}</h3>
              <p className={cn('mt-2 text-[15px] leading-relaxed', last ? 'text-white/70' : 'text-sub')}>{s.text}</p>
            </Reveal>
          );
        })}
      </ol>
    </section>
  );
}
