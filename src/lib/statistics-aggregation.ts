// تجمیع خودکار آمار از ریز داده‌ها (پایین به بالا)
//
// چرا این ماژول: در مدل قبلی کاربر «کل = ۳۰» و سپس دستی «فعال = ۲۵» را
// وارد می‌کرد و سامانه فقط بررسی می‌کرد که جمع‌ها بخوانند. نتیجه دو محدودیت
// ساختاری بود:
//
//   ۱. اگر جمع نمی‌خواند، داده رد می‌شد و کاربر باید دنبال خطا می‌گشت.
//   ۲. تفکیک ترکیبی ممکن نبود؛ چون «وضعیت» و «محل استقرار» دو بُعد جدا
//      ذخیره می‌شدند، پاسخ «چند انجمن فعال در افغانستان داریم؟» گم می‌شد.
//
// اکنون کاربر هر رکورد را با ویژگی‌هایش ثبت می‌کند و این ماژول همهٔ
// تجمیع‌ها را از همان یک منبع می‌سازد. نتیجه:
//
//   • مغایرت مجموع ساختاراً غیرممکن است (چون عددی دستی وارد نمی‌شود).
//   • تفکیک ترکیبی دقیق است (چون ویژگی‌ها روی هر رکورد کنار هم هستند).
//   • مقدار والد خودکار از فرزندان ساخته می‌شود، نه دستی.
//
// خروجی، همان ساختار Dimension/Category مدل قبلی است؛ بنابراین داشبورد،
// تاریخچه و مقایسهٔ موجود بدون تغییر کار می‌کنند.
//
// این فایل نقطهٔ ورود ماژول است؛ پیاده‌سازی به فایل‌های هم‌خانوادهٔ
// statistics-aggregation-* منتقل شده و همهٔ خروجی‌ها از همین مسیر
// در دسترس‌اند (مسیر واردکردن مصرف‌کنندگان تغییری نکرده است).

export type {
  AggregationAttribute,
  AggregationDimension,
  AggregationNode,
  AggregationRecord,
  AggregationResult,
  AggregationValue,
} from "./statistics-aggregation-model";
export {
  aggregateAttribute,
  aggregateReport,
  countByCombination,
} from "./statistics-aggregation-aggregate";
export { validateRecords } from "./statistics-aggregation-validate";
export type { ParsedValue, ParseResult } from "./statistics-aggregation-parse";
export { formatIndentedValues, parseIndentedValues } from "./statistics-aggregation-parse";
export { SCIENTIFIC_ASSOCIATION_PRESET } from "./statistics-aggregation-preset";
