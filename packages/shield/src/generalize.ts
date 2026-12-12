// Keeps the meaning of a number while dropping the exact value: 28.500.000đ becomes ~28 triệu, a birth date becomes an age.
// Plain code, no model: nothing here can change a dosage or a lab result. It cannot be undone.
// shortcut: digits with separators or a currency only; amounts in words ("28 triệu rưỡi") are left as they are

const MONEY = /(?<![\d.,])(\d{1,3}(?:([.,])\d{3})(?:\2\d{3})+|\d{7,12})(?![.,]?\d)(\s?(?:đ|₫|vnđ|vnd|đồng)(?!\p{L}))?/giu;
// without a currency, only a grouped number right after one of these words is money
const MONEY_WORDS = /(?:lương|thu nhập|dư nợ|số dư|khoản vay|vay|nợ|trả)\D{0,20}$/iu;
const BIRTH = /(?<!\p{L})(?:ngày sinh|sinh ngày|sinh năm|năm sinh|dob)\s*[:-]?\s*(?:(\d{1,2})[/.-](\d{1,2})[/.-])?(\d{4})(?!\d)/giu;

/** Two significant figures, rounded down, so the result never overstates. */
function roughly(value: number): string {
  const [unit, size] = value >= 1e9 ? ['tỷ', 1e9] as const : ['triệu', 1e6] as const;
  const x = value / size;
  const step = 10 ** (Math.floor(Math.log10(x)) - 1);
  return `~${String(Number((Math.floor(x / step + 1e-9) * step).toFixed(1))).replace('.', ',')} ${unit}`;
}

export function generalize(text: string, now = new Date()): string {
  return text
    .replace(MONEY, (all: string, digits: string, separator: string | undefined, currency: string | undefined, at: number, src: string) => {
      const value = Number(digits.replace(/[.,]/g, ''));
      const money = currency || (separator && MONEY_WORDS.test(src.slice(Math.max(0, at - 30), at)));
      return money && value >= 1e6 ? roughly(value) : all;
    })
    .replace(BIRTH, (all: string, day: string | undefined, month: string | undefined, year: string) => {
      const [y, m, d] = [Number(year), Number(month ?? 1), Number(day ?? 1)];
      const date = new Date(Date.UTC(y, m - 1, d));
      if (y < 1900 || date > now || date.getUTCMonth() !== m - 1) return all;
      const beforeBirthday = month && (now.getUTCMonth() + 1 < m || (now.getUTCMonth() + 1 === m && now.getUTCDate() < d));
      return `${now.getUTCFullYear() - y - (beforeBirthday ? 1 : 0)} tuổi`;
    });
}
