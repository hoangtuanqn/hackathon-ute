import Button from '@/components/ui/Button';
import LiveConsole from './LiveConsole';

export default function Hero() {
  return (
    <section id="top" className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="bg-arch-grid pointer-events-none absolute inset-x-0 top-0 h-[560px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_18%,black_40%,transparent_100%)]"
      />
      <div className="relative mx-auto max-w-6xl px-6 pb-8 pt-14 text-center lg:pt-20">
        <div
          style={{ animationDelay: '0s' }}
          className="animate-rise mx-auto inline-flex items-center gap-2 rounded-full border border-line bg-paper/90 px-3.5 py-1.5 text-[13px] font-medium text-sub shadow-[0_1px_2px_rgba(15,23,42,.05)]"
        >
          <span className="h-2 w-2 rounded-full bg-blue" aria-hidden="true" />
          <span>Cổng bảo mật runtime · API &amp; AI Agent</span>
        </div>
        <h1 style={{ animationDelay: '.06s' }} className="animate-rise mx-auto mt-6 max-w-4xl text-balance font-display text-4xl font-semibold leading-[1.24] tracking-[-0.01em] sm:text-6xl lg:text-[4.25rem]">
          Chặn tấn công vào API và AI agent <em className="not-italic text-blue">ngay từ cổng.</em>
        </h1>
        <p style={{ animationDelay: '.12s' }} className="animate-rise mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-sub sm:text-[1.15rem]">
          BitHawk kiểm tra mọi yêu cầu và mọi lời gọi tool trước khi thực thi. Chặn truy cập sai quyền, prompt injection và rò rỉ dữ liệu, đồng thời ghi lại lý do dễ hiểu cho từng quyết định.
        </p>
        <div style={{ animationDelay: '.18s' }} className="animate-rise mt-9 flex flex-wrap justify-center gap-3">
          <Button to="/login">
            Dùng thử miễn phí
            <svg className="h-4 w-4 transition group-hover:translate-x-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M5 12h14m-6-6 6 6-6 6" /></svg>
          </Button>
          <Button variant="outline" href="#demo">Xem demo</Button>
        </div>
        <LiveConsole />
      </div>
    </section>
  );
}
