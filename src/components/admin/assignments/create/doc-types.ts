// ثابت‌ها و کمک‌تابع‌های فرم تکلیف — از CreateAssignmentDialog جدا شده (طرح تقسیم، ردیف ۱۴)
import { Megaphone, MessageSquareText, Stamp, FileText } from "lucide-react";
import { addDaysKey, addMonthsKey } from "@/lib/jalali";
import type { DocType, Importance } from "@/lib/types";
export function toMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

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

/** آیکن کارت نوع سند — دستور شفاهی / نامه / مصوبه / ابلاغیه */
export const DOC_TYPE_ICON: Record<DocType, typeof FileText> = {
  verbal: MessageSquareText,
  note: FileText,
  council: Stamp,
  memo: Megaphone,
};

/** نقطهٔ رنگی درجه اهمیت — فقط از توکن‌های رنگ طرح */
export const IMPORTANCE_DOT: Record<Importance, string> = {
  normal: "bg-cprimary",
  urgent: "bg-cwarn",
  critical: "bg-cdanger",
};

/** یک نامزد مجری/رونوشت — نمایش با «عنوان سمت» و تصویر */
export interface Candidate {
  id: string;
  /** عنوان نمایشی — سمت سازمانی (یا «دفتر»)، نه نام شخص */
  label: string;
  /** نام واقعی برای حروف اولِ آواتار در نبود تصویر */
  avatarName: string;
  photo: string | null;
  color: string;
  /** سابقهٔ زمان ثبت که دیگر در فهرست فعال نیست — فقط در ویرایش رندر می‌شود */
  preserved?: boolean;
}

/** نقش فعلی یک نامزد در چیپ سه‌حالته */
export type RoleState = "none" | "exec" | "cc";

