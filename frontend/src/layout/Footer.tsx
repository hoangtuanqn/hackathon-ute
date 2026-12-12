import Logo from '@/components/Logo';
import { FOOTER_COLUMNS } from '@/constants/landing';

const socials = [
  { label: 'GitHub', path: 'M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.15-1.11-1.46-1.11-1.46-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.5 9.5 0 0 1 12 6.8c.85 0 1.71.11 2.5.34 1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z' },
  { label: 'X', path: 'M17.75 3h3.1l-6.77 7.74L22 21h-6.24l-4.89-6.39L5.28 21H2.17l7.24-8.28L1.75 3h6.4l4.42 5.84L17.75 3Zm-1.09 16.14h1.72L7.17 4.76H5.33l11.33 14.38Z' },
  { label: 'LinkedIn', path: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4V21H3V9.75Zm6.5 0h3.84v1.54h.05c.53-1 1.84-2.04 3.79-2.04 4.05 0 4.8 2.67 4.8 6.14V21h-4v-4.82c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55V21h-4V9.75Z' },
];

export default function Footer() {
  return (
    <footer className="border-t border-line bg-paper">
      <div className="mx-auto max-w-6xl px-6 pt-16">
        <div className="grid gap-12 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <Logo className="h-11" />
            <p className="mt-5 max-w-xs text-[15px] leading-relaxed text-sub">Bảo mật runtime cho API và AI agent. Kiểm tra mọi yêu cầu trước khi chúng chạm tới hệ thống của bạn.</p>
            <div className="mt-6 flex gap-2">
              {socials.map((s) => (
                <a key={s.label} href="#top" aria-label={s.label} className="grid h-10 w-10 place-items-center rounded-full border border-line text-sub transition-[transform,border-color,background-color,color] duration-300 hover:-translate-y-0.5 hover:border-ink hover:bg-ink hover:text-cream">
                  <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d={s.path} /></svg>
                </a>
              ))}
            </div>
          </div>
          {FOOTER_COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <p className="font-mono text-[13px] font-medium uppercase tracking-[.16em] text-ink">{col.title}</p>
              <ul className="mt-5 space-y-3 text-[15px] text-sub">
                {col.links.map((l) => <li key={l.label}><a href={l.href} className="transition-colors hover:text-blue">{l.label}</a></li>)}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line py-7 text-[15px] text-sub">
          <span>© 2026 BitHawk. Bảo lưu mọi quyền.</span>
          <span className="flex gap-6"><a href="#policy" className="transition-colors hover:text-ink">Quyền riêng tư</a><a href="#faq" className="transition-colors hover:text-ink">Điều khoản</a><a href="#platform" className="transition-colors hover:text-ink">Bảo mật</a></span>
        </div>
      </div>
    </footer>
  );
}
