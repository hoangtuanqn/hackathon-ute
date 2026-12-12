// Text as the model sees it, with each masked value drawn as a chip.
const TOKEN = /(<[A-Z_]+_\d+#[0-9a-f]{8}>|\[[A-Z_]+\])/g;

export const TYPE_VI: Record<string, string> = {
  PHONE: 'số điện thoại', EMAIL: 'email', CCCD: 'số CCCD', CMND: 'số CMND', CARD: 'số thẻ', NAME: 'tên người', ADDRESS: 'địa chỉ',
  BANK_ACCOUNT: 'số tài khoản', ORDER_ID: 'mã đơn', TAX_CODE: 'mã số thuế', BHYT: 'mã BHYT', SECRET: 'khoá bí mật', MEDICAL_FACILITY: 'cơ sở y tế',
};

export const tokenTypes = (text: string) => [...new Set([...text.matchAll(TOKEN)].map((m) => /[A-Z]+(?:_[A-Z]+)*/.exec(m[0])![0]))];

export default function TokenText({ text }: { text: string }) {
  return (
    <p className="whitespace-pre-wrap leading-7 [overflow-wrap:anywhere]">
      {text.split(TOKEN).map((part, i) => {
        if (i % 2 === 0) return part;
        const [, type, n] = /^[<[]([A-Z_]+?)(?:_(\d+)#[0-9a-f]{8})?[>\]]$/.exec(part) ?? [];
        return (
          <span key={i} title={part} className="mx-0.5 inline-block rounded-sm bg-blue px-1.5 font-mono text-xs font-semibold leading-5 text-white">
            {TYPE_VI[type ?? ''] ?? type}{n ? ` #${n}` : ''}
          </span>
        );
      })}
    </p>
  );
}
