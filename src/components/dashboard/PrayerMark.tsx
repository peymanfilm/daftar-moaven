"use client";

// نشانگر خاص «نماز و اذان» — آیکن ماه و ستاره با رنگ توکن --free
// از این نشان در همهٔ فهرست‌های رویداد (خط زمانی، هفته، جستجو، ماموریت، خانه) استفاده می‌شود
// تا ردیف‌های نماز در یک نگاه از رویدادها اداری متمایز باشند.

import { MoonStar } from "lucide-react";

export function PrayerMark({
  size = 12,
  color = "var(--free)",
  className = "",
}: {
  size?: number;
  color?: string; // پیش‌فرض توکن سبز «آزاد/نماز»؛ داخل چیپ سبزِ پر، سفید بدهید
  className?: string;
}) {
  return (
    <MoonStar
      size={size}
      strokeWidth={2}
      aria-hidden
      className={"shrink-0 " + className}
      style={{ color }}
    />
  );
}
