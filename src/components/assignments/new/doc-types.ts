// ثابت‌ها و کمک‌تابع‌های نوع سند تکلیف — از NewAssignmentOverlay جدا شده (طرح تقسیم، ردیف ۴)
import { Gavel, MessageCircle, Mic, StickyNote } from "lucide-react";
import { addDaysKey, addMonthsKey } from "@/lib/jalali";
import type { DocType } from "@/lib/types";
export const DOC_TYPES: { key: DocType; label: string; icon: React.ElementType }[] = [
  { key: "note", label: "نامه", icon: StickyNote },
  { key: "verbal", label: "دستور شفاهی", icon: Mic },
  { key: "council", label: "مصوبه", icon: Gavel },
  { key: "memo", label: "ابلاغیه", icon: MessageCircle },
];

/** برچسب‌های گزینهٔ سریع مهلت — مقصد هر گزینه نسبت به «تاریخ سند» حساب می‌شود، نه امروز */
export const QUICK_DEADLINE_LABELS = ["۱ روز", "۳ روز", "۱ هفته", "۱ ماه"] as const;

/** تاریخ مقصد یک گزینهٔ سریع نسبت به تاریخ پایه (تاریخ سند/مصوبه) */
export function quickDeadlineKey(label: string, base: string): string {
  switch (label) {
    case "۱ روز":
      return addDaysKey(base, 1);
    case "۳ روز":
      return addDaysKey(base, 3);
    case "۱ هفته":
      return addDaysKey(base, 7);
    default:
      // یک ماهِ تقویمی شمسی — نه ۳۰ روز ثابت؛ روزِ مازاد بر طول ماه مقصد به پایان ماه گیر می‌افتد
      return addMonthsKey(base, 1);
  }
}
