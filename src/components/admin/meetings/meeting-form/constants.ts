// ثابت‌های مشترک دیالوگ ثبت/ویرایش رویداد — از MeetingFormDialog جدا شده (طرح تقسیم، ردیف ۱)

import { CalendarClock, Settings2, Tag, Users } from "lucide-react";
import type { MealType } from "@/lib/types";
import type { TopCategory } from "@/components/app/create-meeting/config";

export type AccentTone = "primary" | "info" | "success" | "warn" | "neutral";

export const ACCENTS: Record<AccentTone, { color: string; soft: string }> = {
  primary: { color: "var(--primary)", soft: "var(--primary-soft)" },
  info: { color: "var(--indigo)", soft: "color-mix(in srgb, var(--indigo) 12%, transparent)" },
  success: { color: "var(--success)", soft: "color-mix(in srgb, var(--success) 12%, transparent)" },
  warn: { color: "var(--warn)", soft: "color-mix(in srgb, var(--warn) 12%, transparent)" },
  neutral: { color: "var(--text-soft)", soft: "color-mix(in srgb, var(--text-soft) 10%, transparent)" },
};

export const CATEGORY_TONES: Record<TopCategory, AccentTone> = {
  jalaseh: "primary",
  malalez: "info",
  bazdid: "warn",
  amoozesh: "success",
};

/** مراحل فرم — هر مرحله یک رنگ تأکید دارد تا فرم یکنواخت نباشد */
export const STEPS: { key: string; label: string; tone: AccentTone; icon: React.ElementType }[] = [
  { key: "type", label: "نوع رویداد", tone: "primary", icon: Tag },
  { key: "when", label: "زمان و مکان", tone: "info", icon: CalendarClock },
  { key: "people", label: "افراد", tone: "success", icon: Users },
  { key: "extra", label: "تکمیل و تنظیمات", tone: "warn", icon: Settings2 },
];

/** راهنمای کوتاه هر مرحله — مرحله‌های بدون راهنما خالی می‌مانند */
export const STEP_HINTS = [
  "دسته و دامنه را انتخاب کنید؛ زیرنوع‌های جلسهٔ درون‌سازمانی در همین مرحله مشخص می‌شوند.",
  "",
  "",
  "واحد برگزارکننده، پذیرایی، تدریس و تکرار را اینجا کامل کنید — سپس رویداد را ثبت کنید.",
];

export const MEAL_TYPES: MealType[] = ["breakfast", "lunch", "dinner", "other"];

/** بازه‌های تاریخ پیشنهادی برای انتخاب یک‌ضربه‌ای */
export const QUICK_DATE_OFFSETS = [
  { label: "امروز", days: 0 },
  { label: "فردا", days: 1 },
  { label: "هفتهٔ بعد", days: 7 },
] as const;
