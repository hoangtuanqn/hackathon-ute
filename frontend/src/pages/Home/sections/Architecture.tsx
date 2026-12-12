import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';

const Arrow = () => (
  <svg className="mx-auto h-6 w-10 rotate-90 text-blue lg:rotate-0" viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M0 12h34m-8-8 8 8-8 8" /></svg>
);
const lift = 'rounded-xl border border-line bg-paper px-5 py-4 font-medium shadow-[0_1px_2px_rgba(15,23,42,.04)] transition-[transform,border-color,box-shadow,opacity] duration-300 hover:-translate-y-1 hover:border-blue/35 hover:shadow-[0_18px_40px_-22px_rgba(15,23,42,.18)]';
const stages = ['Xác thực · chống BOLA', 'Schema · giới hạn tần suất', 'LLM Guard · che PII', 'Agent Firewall · chính sách'];

export default function Architecture() {
  return (
    <section id="architecture" className="mx-auto max-w-6xl px-6 py-24">
      <SectionHeading label="§ 03 — Kiến trúc" title="Đứng giữa client và hệ thống của bạn. Phía sau giữ nguyên." />
      <div className="mt-12 grid items-center gap-6 lg:grid-cols-[1fr_auto_1.5fr_auto_1fr]">
        <div className="space-y-3">{['Ứng dụng Web & Mobile', 'Tích hợp đối tác', 'AI Agent'].map((t, i) => <Reveal key={t} delay={i} className={lift}>{t}</Reveal>)}</div>
        <Arrow />
        <Reveal className="rounded-3xl bg-ink p-6 text-cream antialiased">
          <p className="font-mono text-[13px] font-medium uppercase tracking-widest text-sky">BitHawk Gateway</p>
          <ol className="mt-5 space-y-2 text-[15px]">
            {stages.map((t, i) => (
              <li key={t} className="flex items-center gap-3 rounded-lg bg-white/5 px-4 py-2.5 transition-colors hover:bg-white/10"><span className="font-mono text-[13px] text-sky">0{i + 1}</span>{t}</li>
            ))}
            <li className="flex items-center gap-3 rounded-lg bg-blue px-4 py-2.5 font-semibold"><span className="font-mono text-[13px] text-white/75">05</span>Cho phép · Chặn · Hỏi người duyệt</li>
          </ol>
        </Reveal>
        <Arrow />
        <div className="space-y-3">{['API REST / GraphQL', 'Mô hình LLM & Tool', 'Cơ sở dữ liệu'].map((t, i) => <Reveal key={t} delay={i} className={lift}>{t}</Reveal>)}</div>
      </div>
    </section>
  );
}
