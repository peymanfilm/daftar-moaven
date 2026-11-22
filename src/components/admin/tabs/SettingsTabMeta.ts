// ثابت‌های تب تنظیمات — از SettingsTab جدا شده (انتقال صرف، بدون تغییر منطق)

import {
  BellRing,
  CalendarDays,
  ClipboardList,
  MessageSquareText,
  Moon,
  Smartphone,
} from "lucide-react";

export const PRESETS: { label: string; days: number[] }[] = [
  { label: "شنبه تا چهارشنبه", days: [0, 1, 2, 3] },
  { label: "شنبه تا پنجشنبه", days: [0, 1, 2, 3, 4] },
  { label: "همهٔ روزها", days: [0, 1, 2, 3, 4, 5, 6] },
];

/** بخش‌های تنظیمات — هر بخش یک تب با رندر شرطی */
export type SectionKey = "calendar" | "titles" | "display" | "notify" | "sms" | "apprelease";

export const SECTIONS: { key: SectionKey; label: string; icon: React.ElementType }[] = [
  { key: "calendar", label: "تقویم و ساعات کاری", icon: CalendarDays },
  { key: "titles", label: "عناوین جلسات", icon: ClipboardList },
  { key: "display", label: "نمایش و ترجیحات", icon: Moon },
  { key: "notify", label: "اعلان‌ها و یادآوری", icon: BellRing },
  { key: "sms", label: "اتصال‌ها و پیامک", icon: MessageSquareText },
  { key: "apprelease", label: "نسخهٔ اپ موبایل", icon: Smartphone },
];
