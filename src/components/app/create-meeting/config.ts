// ---------------------------------------------------------------------------
// کانفیگ و ثابت‌های صفحه ثبت رویداد
// ---------------------------------------------------------------------------

import type { MeetingScope, MeetingType } from "@/lib/types";
import { BookOpen, MapPin, User, Users } from "lucide-react";
import { toFa } from "@/lib/format";

export type TopCategory = "malalez" | "jalaseh" | "bazdid" | "amoozesh";

export interface CategoryDef {
  key: TopCategory;
  label: string;
  icon: React.ElementType;
}

export const CATEGORIES: CategoryDef[] = [
  { key: "jalaseh", label: "جلسه", icon: Users },
  { key: "malalez", label: "ملاقات", icon: User },
  { key: "bazdid", label: "بازدید", icon: MapPin },
  { key: "amoozesh", label: "تدریس", icon: BookOpen },
];

export const TYPE_FOR: Record<TopCategory, Record<MeetingScope, MeetingType>> = {
  malalez: { internal: "internal_applicant", external: "external_applicant" },
  // جلسهٔ برون‌سازمانی نوع مستقل دارد (external_meeting) — دیگر «ارباب رجوع» تحمیل نمی‌شود
  jalaseh: { internal: "internal_deputy", external: "external_meeting" },
  bazdid: { internal: "internal_training", external: "external_training" },
  amoozesh: { internal: "internal_teaching", external: "external_teaching" },
};

// زیرنوع‌های «رویدادٔ درون‌سازمانی» — تنها شاخه‌ای که بیش از یک گزینه دارد
export const JALASEH_SUBTYPES: MeetingType[] = [
  "internal_deputy",
  "internal_external_deputy",
  "internal_presidency",
];

export const SUBTYPE_SHORT: Partial<Record<MeetingType, string>> = {
  internal_deputy: "داخل معاونت",
  internal_external_deputy: "برون معاونت",
  internal_presidency: "ریاست",
};

/** نگاشت نوع ذخیره‌شده به دستهٔ فرم (برای حالت ویرایش) */
export function categoryOf(type: MeetingType): TopCategory {
  if (type.endsWith("_teaching")) return "amoozesh";
  if (type.endsWith("_training")) return "bazdid";
  if (type.endsWith("_applicant")) return "malalez";
  return "jalaseh";
}

/** نگاشت انواع قدیمی (سازگاری با دادهٔ پیش از بازطراحی مدل) */
export const LEGACY_TYPE_MAP: Record<string, MeetingType> = {
  urgent: "internal_external_deputy",
  internal: "internal_deputy",
  guest: "internal_applicant",
  prayer: "internal_training",
  teaching: "internal_teaching",
  council: "internal_presidency",
};

// مدت‌های انتخاب سریع — چیپ‌های رسمی دستورالعمل: ۱۵ دقیقه، ۳۰ دقیقه، ۱ ساعت، ۲ ساعت
// با انتخاب هر چیپ، زمان پایان آنی و خودکار محاسبه می‌شود (فیلد درج دستی حذف شده است)
export const DURATIONS = [15, 30, 60, 120];

export function durationChipLabel(min: number): string {
  return min % 60 === 0 ? `${toFa(min / 60)} ساعت` : `${toFa(min)} دقیقه`;
}
