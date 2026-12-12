import Reveal from '@/components/ui/Reveal';
import SectionHeading from '@/components/ui/SectionHeading';
import { COMPARE_ROWS, type Support } from '@/constants/landing';

function Mark({ value }: { value: Support }) {
  if (value === 'yes') return <svg className="mx-auto h-5 w-5 text-blue" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-label="Yes"><path d="m5 12 5 5L20 7" /></svg>;
  if (value === 'partial') return <span className="text-[13px] font-medium text-sub">Partial</span>;
  return <span className="text-sub/40" aria-label="No">—</span>;
}

export default function Compare() {
  return (
    <section id="compare" className="mx-auto max-w-5xl px-6 py-24">
      <SectionHeading center label="§ 09 — Comparison" title="How it differs from a WAF or a standard gateway" />
      <Reveal className="mt-12 overflow-x-auto rounded-3xl border border-line bg-paper">
        <table className="w-full min-w-160 table-fixed">
          <colgroup>
            <col className="w-[46%]" />
            <col className="w-[18%]" />
            <col className="w-[18%]" />
            <col className="w-[18%]" />
          </colgroup>
          <thead>
            <tr>
              <th className="px-6 py-5 text-left text-[15px] font-medium text-sub">Capability</th>
              <th className="px-4 py-5 text-center text-[15px] font-semibold">WAF</th>
              <th className="px-4 py-5 text-center text-[15px] font-semibold">Standard gateway</th>
              <th className="bg-ink px-4 py-5 text-center text-[15px] font-bold text-cream">BitHawk</th>
            </tr>
          </thead>
          <tbody className="text-[15px]">
            {COMPARE_ROWS.map((r) => (
              <tr key={r.capability} className="border-t border-line transition-colors hover:bg-cream/60">
                <th scope="row" className="px-6 py-4 text-left font-medium">{r.capability}</th>
                <td className="px-4 py-4 text-center"><Mark value={r.waf} /></td>
                <td className="px-4 py-4 text-center"><Mark value={r.gateway} /></td>
                <td className="bg-ink/[.04] px-4 py-4 text-center"><Mark value={r.bithawk} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Reveal>
      <p className="mt-4 text-center text-[13px] text-sub">Compared by solution category, not against any specific product.</p>
    </section>
  );
}
