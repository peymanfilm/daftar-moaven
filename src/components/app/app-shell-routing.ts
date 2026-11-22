// نگاشت‌های ناوبری و نوع لایه‌های پوسته — استخراج‌شده از AppShell (بدون تغییر رفتار)

import type { Tab } from "./BottomNav";
import type { PageKey } from "@/lib/url-route";

export type Overlay =
  | null
  | { kind: "create"; editId?: string; missionId?: string; fromId?: string }
  | { kind: "detail"; meetingId: string }
  | { kind: "assignment-new"; editId?: string; docType?: string }
  | { kind: "assignment-detail"; assignmentId: string }
  | { kind: "trip"; missionId?: string };

/** نگاشت تب‌های پوسته به کلید مسیر در URL — خانه آدرس تخت `/` دارد */
export const TAB_TO_PAGE: Record<Tab, PageKey | null> = {
  home: null,
  overview: "overview",
  dashboard: "meetings",
  assignments: "assignments",
  followups: "followups",
  missions: "missions",
  notifications: "notifications",
  settings: "settings",
};

export const PAGE_TO_TAB: Record<PageKey, Tab> = {
  overview: "overview",
  meetings: "dashboard",
  assignments: "assignments",
  followups: "followups",
  missions: "missions",
  notifications: "notifications",
  directors: "home",
  settings: "settings",
};

/** نگاشت تب پوسته به آیتم رجیستری منو — تصمیم نمایش از مجوزهای مؤثر کاربر (فاز ۳) */
export const TAB_MENU_ID: Record<Tab, string> = {
  home: "home",
  overview: "dashboard",
  dashboard: "meetings",
  assignments: "assignments",
  followups: "followups",
  missions: "missions",
  notifications: "notifications",
  settings: "profile",
};
