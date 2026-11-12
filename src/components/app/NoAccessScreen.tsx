"use client";

// صفحهٔ «عدم دسترسی» موبایل — برای تب‌هایی که کاربر مجوزشان را ندارد.
// ناوبری ثابت می‌ماند (طبق AGENTS.md) و فقط محتوای صفحه بسته و امن می‌شود.
// این لایه فقط تجربهٔ کاربری است؛ کنترل اصلی و مستقل در API سرور است.

import { ShieldCheck } from "lucide-react";

export function NoAccessScreen({ title }: { title: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 bg-cbg px-8 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cborder bg-ccard text-cmuted">
        <ShieldCheck size={26} />
      </span>
      <p className="text-[15.5px] font-extrabold text-ctext">دسترسی ندارید</p>
      <p className="text-[13px] font-semibold leading-6 text-cmuted">
        بخش «{title}» برای نقش شما فعال نیست یا مجوز آن توسط معاون محدود شده است.
      </p>
      <p className="text-[11.5px] font-semibold text-cmuted">
        با بازگشت به برنامه، مجوزهای شما به‌طور خودکار نوسازی می‌شود.
      </p>
    </div>
  );
}
