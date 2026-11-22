// تایپ‌ها و ثابت‌های تب داشبورد — از DashboardTab جدا شده (انتقال صرف، بدون تغییر منطق)

export type DashTab = "summary" | "reports" | "performance" | "activity";

export const DASH_TABS: { key: DashTab; label: string }[] = [
  { key: "summary", label: "خلاصه" },
  { key: "reports", label: "گزارش‌های مدیریتی" },
  { key: "performance", label: "عملکرد واحدها" },
  { key: "activity", label: "فعالیت‌های اخیر" },
];

export type PerfSortKey = "active" | "overdue" | "archived" | "onTime";

export const PERF_PAGE_SIZE = 10;
