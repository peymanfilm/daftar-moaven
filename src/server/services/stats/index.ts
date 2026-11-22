// منطق دامنهٔ «گزارش‌ها و آمار» — تحلیل تحقق تکالیف، تأخیرها و بار کاری
//
// همهٔ محاسبات روی دیتابیس انجام می‌شود (aggregate) تا پنل مدیریت سریع بماند.
// مرجع «تأخیر» = تکلیف فعال با مهلت گذشته (بر پایهٔ dateKey امروز).
// تقسیم طرح (ردیف ۱۷): types.ts + helpers.ts + dashboard.ts — قرارداد export حفظ شده.

export * from "./types";
export { getAdminStats } from "./dashboard";
