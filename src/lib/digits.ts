// ارقام فارسی — تنها مرجع تبدیل رقم در کل پروژه (جلوگیری از تکرار در format/jalali/BottomNav)
export const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const FA_RE = /[0-9]/g;
const FA_IN_RE = /[۰-۹]/g;
const AR_IN_RE = /[٠-٩]/g;

/** لاتین -> فارسی: 123 => ۱۲۳ */
export function toFaDigits(input: number | string): string {
  return String(input).replace(FA_RE, (d) => FA_DIGITS[Number(d)]);
}

/** فارسی/عربی -> لاتین: ۱۲۳ => 123 */
export function toEnDigits(input: string): string {
  return input
    .replace(FA_IN_RE, (d) => String(FA_DIGITS.indexOf(d)))
    .replace(AR_IN_RE, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
}
