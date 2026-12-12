import { useState } from 'react';
import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';

const points = ['Mỗi lần giữ lại đều kèm lý do dễ hiểu', 'Mọi quyết định được ghi vào nhật ký kiểm toán', 'Dùng được cả với Lark'];

interface Decision {
  status: 'approved' | 'rejected';
  message: string;
}

export default function Approval() {
  const [decision, setDecision] = useState<Decision | null>(null);
  return (
    <section className="mx-auto max-w-6xl px-6 py-24">
      <div className="grid items-center gap-14 lg:grid-cols-2">
        <div>
          <SectionHeading label="§ 05 — Con người trong vòng kiểm soát" title="Hành động rủi ro được chuyển thẳng cho người duyệt" />
          <p className="mt-5 max-w-md text-lg text-sub">Tin nhắn Telegram nêu rõ agent định làm gì và vì sao bị giữ lại. Chạm một lần để duyệt hoặc từ chối.</p>
          <ul className="mt-8 space-y-3 text-sub">{points.map((p) => <li key={p} className="flex gap-3"><span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue" />{p}</li>)}</ul>
        </div>
        <Reveal className="mx-auto w-full max-w-sm rounded-3xl border border-line bg-[#eef2f6] p-4 shadow-[0_12px_32px_-18px_rgba(15,23,42,.18)]">
          <div className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-sub"><span className="grid h-7 w-7 place-items-center rounded-full bg-blue text-white">B</span>BitHawk Bot</div>
          <div className="rounded-2xl rounded-tl-sm bg-paper p-4 text-[15px]">
            <p className="font-semibold text-red">Cần phê duyệt: gửi email</p>
            <p className="mt-2 text-sub">Agent <b className="text-ink">support-agent</b> muốn gửi email tới <b className="text-ink">x@unknown.io</b>.</p>
            <p className="mt-2 rounded-lg bg-cream p-3 text-[13px] leading-relaxed text-sub">Lý do: địa chỉ này chỉ xuất hiện trong một email không tin cậy, không có trong yêu cầu của người dùng.</p>
            {decision ? (
              <div className="animate-rise mt-3 flex items-center justify-between gap-3 rounded-lg bg-ink px-3 py-2.5 text-[13px] text-cream">
                <span className="flex items-center gap-2">
                  <span className={decision.status === 'rejected' ? 'h-2 w-2 shrink-0 rounded-full bg-coral' : 'h-2 w-2 shrink-0 rounded-full bg-sky'} />
                  {decision.message}
                </span>
                <button
                  type="button"
                  onClick={() => setDecision(null)}
                  className="shrink-0 rounded border border-white/20 px-2.5 py-0.5 font-mono text-xs text-white/80 transition-colors hover:border-white/50 hover:text-cream"
                >
                  Đặt lại
                </button>
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setDecision({ status: 'approved', message: 'Đã duyệt. Hành động đã chạy và được ghi nhật ký.' })} className="h-10 rounded-lg bg-cream text-[15px] font-semibold transition-colors hover:bg-line active:scale-95">Duyệt</button>
                <button type="button" onClick={() => setDecision({ status: 'rejected', message: 'Đã từ chối. Hành động bị chặn và được ghi nhật ký.' })} className="h-10 rounded-lg bg-red text-[15px] font-semibold text-white transition-[filter,transform] hover:brightness-110 active:scale-95">Từ chối</button>
              </div>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
