// اعلان‌ها، تنظیمات پنل و انتشار اپ — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiGet, apiPatch, apiPost } from "../api";

// ---------------- اعلان‌ها ----------------

export interface NotifInput {
  kind: "reminder" | "moved" | "invite" | "cancel" | "info" | "accepted" | "rejected";
  title: string;
  body: string;
}

export async function createNotif(input: NotifInput): Promise<void> {
  await apiPost<{ notif: unknown }>("/api/notifs", input);
}

// ---------------- تنظیمات دفتر ----------------

export interface AdminSettings {
  workDays: number[];
  workStart: number;
  workEnd: number;
  specialAlert: boolean;
  theme: "dark" | "light";
  autoSync: boolean;
  sysReminders: boolean;
  reminderLead: number;
  morningDigest: boolean;
  digestMin: number;
  autoSmsReminder: boolean;
  autoSmsReminderLead: number;
  /** عناوین جلسات پرتکرار برای نوع سند «مصوبه» — انتخاب سریع در فرم تکلیف جدید */
  councilTitles: string[];
}

export async function fetchSettings(): Promise<AdminSettings> {
  const data = await apiGet<{ settings: AdminSettings }>("/api/settings");
  return data.settings;
}

export async function updateSettings(patch: Partial<AdminSettings>): Promise<AdminSettings> {
  const data = await apiPatch<{ settings: AdminSettings }>("/api/settings", patch);
  return data.settings;
}

// ---------------- آمار و گزارش‌ها ----------------


export interface AppReleaseCurrent {
  version: string;
  minVersion: string;
  apkUrl: string;
  notes: string;
  force: boolean;
  publishedAt: string;
}

/** یک ردیف تاریخچهٔ انتشار */
export interface AppReleaseHistoryItem {
  version: string;
  minVersion: string;
  force: boolean;
  active: boolean;
  apkUrl: string;
  publishedAt: string;
  publishedByName: string | null;
}

export async function fetchAppReleaseState(): Promise<{
  current: AppReleaseCurrent | null;
  history: AppReleaseHistoryItem[];
}> {
  return apiGet("/api/settings/app-release");
}

export async function publishAppRelease(input: {
  version: string;
  minVersion: string;
  apkUrl: string;
  notes: string;
  force: boolean;
}): Promise<{ current: AppReleaseCurrent }> {
  return apiPost("/api/settings/app-release", input);
}
