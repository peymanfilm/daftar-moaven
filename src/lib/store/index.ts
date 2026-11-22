"use client";

// مخزن حالت کل اپلیکیشن (Zustand) — اکنون **سرور-محور**
//
// تغییر معماری نسبت به نسخهٔ قبلی:
//   • منبع حقیقت، دیتابیس سرور است؛ localStorage فقط برای «ورود» و کش سبک استفاده می‌شود.
//   • هر عملیات نوشتن (add/update/...) بلافاصله روی سرور انجام و سپس وضعیت همگام می‌شود.
//   • برای تجربهٔ روان، به‌روزرسانی خوش‌بینانه (optimistic) اعمال و در صورت خطا برگشت می‌خورد.
//   • نام توابع و شکل State حفظ شده تا کامپوننت‌ها بدون تغییر کار کنند.
// تقسیم طرح (ردیف ۲۰): الگوی رسمی slices — هر دامنهٔ داده یک اسلایس (session،
// meetings، missions، assignments، notifications، settings) و ترکیب آن‌ها همین‌جا؛
// useApp همان export قبلی می‌ماند.

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { dateToKey } from "../jalali";
import type { Person } from "../types";
import type { AppState } from "./slices/types";
import type { ServerUser } from "../endpoints";
import { createAssignmentsSlice } from "./slices/assignmentsSlice";
import { createMeetingsSlice } from "./slices/meetingsSlice";
import { createMissionsSlice } from "./slices/missionsSlice";
import { createNotificationsSlice } from "./slices/notificationsSlice";
import { createSessionSlice } from "./slices/sessionSlice";
import { createSettingsSlice } from "./slices/settingsSlice";
import { tempId } from "./slices/helpers";

export { DEFAULT_SETTINGS } from "./slices/settingsSlice";
export type { AppState } from "./slices/types";

/** فاصلهٔ پیش‌فرض همگام‌سازی خودکار (millisecond) — ۲۰ ثانیه */
const POLL_MS = 20_000;

export const useApp = create<AppState>()(
  persist(
    (...a) => ({
      ...createSessionSlice(...a),
      ...createMeetingsSlice(...a),
      ...createMissionsSlice(...a),
      ...createAssignmentsSlice(...a),
      ...createNotificationsSlice(...a),
      ...createSettingsSlice(...a),
    }),
    {
      name: "exec-time-manager",
      storage: createJSONStorage(() => localStorage),
      // فقط داده‌های سبک و ترجیحات محلی ذخیره می‌شوند؛ دادهٔ اصلی از سرور می‌آید
      partialize: (s) => ({
        seedDay: s.seedDay,
        settings: s.settings,
        firedReminders: s.firedReminders,
        triggerLastSyncAt: s.lastSyncAt,
      }),
      skipHydration: true,
      // فقط هیدریشن؛ بارگذاری داده در AppShell با فراخوانی seed() انجام می‌شود
    },
  ),
);

// ---------------------------------------------------------------------------
// ابزارهای جانبی سازگار با امپورت‌های قبلی
// ---------------------------------------------------------------------------

/** شناسهٔ یکتای محلی — برای ایجاد خوش‌بینانه تا پاسخ سرور */
export function newId(prefix: string): string {
  return tempId(prefix);
}

/** نام نمایشی یک کاربر بر اساس شناسه */
export function busyLabel(pid: string): string {
  const person = useApp.getState().people.find((p) => p.id === pid);
  return person?.name ?? pid;
}

/** کاربر بر اساس شناسه (خواندن لحظه‌ای از وضعیت) — جانشین `personById` قدیمی */
export function personOf(pid: string): Person {
  const { people } = useApp.getState();
  return (
    people.find((p) => p.id === pid) ?? {
      id: pid,
      name: pid,
      role: "",
      color: "#64748b",
      kind: "expert",
    }
  );
}

/** فهرست مدیران کل و رئیس — به‌صورت واکنشی از وضعیت خوانده می‌شود */
export function directorsOf(people: Person[]): Person[] {
  return people.filter((p) => p.kind === "director" || p.kind === "boss");
}

/** آیا نقش جاری اجازهٔ اقدام مدیریتی (رئیس یا مسئول دفتر) دارد؟ */
export function isAdminRole(me: ServerUser | null): boolean {
  return me?.userRole === "boss" || me?.userRole === "secretary";
}

/** تاریخ امروز به شکل dateKey — کمکی مشترک */
export function todayKey(): string {
  return dateToKey(new Date());
}

export { POLL_MS };

// ------------------- منطق تداخل و وقت آزاد (بدون تغییر) -------------------
export { conflictsFor, findCommonFreeSlot } from "../scheduling";
export type { ConflictInfo } from "../scheduling";
