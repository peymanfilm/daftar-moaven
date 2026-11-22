// پیامک رویدادها، پل دستگاه و تنظیمات پیامک — از admin-api.ts جدا شده (طرح تقسیم، ردیف ۱۸)
import { apiGet, apiPost, apiPut } from "../api";
import type { ReminderInput, SmsMessage, SmsRecipient, SmsReminder } from "../types";

// ---------------- پیامک و یادآوری رویداد ----------------

export interface SmsSendResult {
  message: string;
  results: { id: string; name: string; phone: string; status: string; error?: string }[];
  noPhone: { name: string }[];
  invalid: { name: string; phone: string }[];
  duplicates: number;
  /** پیامک‌های در صف — حالت پل دستگاه (گوشی شخصی) */
  queuedCount: number;
  sentCount: number;
  failedCount: number;
}

export interface SmsRecipientItem {
  key: string;
  name: string;
  phone: string | null;
  valid: boolean;
}

export type SmsMode = "panel" | "device" | "none";

/** وضعیت پل دستگاه پیامک (گوشی شخصی به‌عنوان درگاه ارسال) */
export interface SmsDeviceStatus {
  mode: SmsMode;
  smsConfigured: boolean;
  deviceEnabled: boolean;
  deviceToken: string | null;
  deviceLastSeen: string | null;
  deviceOnline: boolean;
  pendingCount: number;
}

export async function fetchSmsRecipients(
  meetingId: string,
): Promise<{ recipients: SmsRecipientItem[]; smsConfigured: boolean; smsMode: SmsMode; deviceOnline: boolean }> {
  return apiGet(`/api/meetings/${meetingId}/sms/invite`);
}

export async function sendMeetingInvites(
  meetingId: string,
  input: { userIds?: string[]; guestIds?: string[]; message?: string; resend?: boolean },
): Promise<SmsSendResult> {
  return apiPost<SmsSendResult>(`/api/meetings/${meetingId}/sms/invite`, input);
}

export async function sendCancelNotify(
  meetingId: string,
  input: { includeReason?: boolean; message?: string; resend?: boolean },
): Promise<SmsSendResult> {
  return apiPost<SmsSendResult>(`/api/meetings/${meetingId}/sms/cancel-notify`, input);
}

export async function fetchMeetingSms(
  meetingId: string,
): Promise<{ messages: SmsMessage[]; reminders: SmsReminder[] }> {
  return apiGet(`/api/meetings/${meetingId}/sms`);
}

export async function fetchMeetingReminders(meetingId: string): Promise<SmsReminder[]> {
  const data = await apiGet<{ reminders: SmsReminder[] }>(`/api/meetings/${meetingId}/reminders`);
  return data.reminders;
}

export async function setMeetingReminders(
  meetingId: string,
  items: ReminderInput[],
): Promise<SmsReminder[]> {
  const data = await apiPut<{ reminders: SmsReminder[] }>(`/api/meetings/${meetingId}/reminders`, {
    items,
  });
  return data.reminders;
}

// ---------------- پل دستگاه پیامک (گوشی شخصی) ----------------

/** خواندن وضعیت پل دستگاه — GET /api/sms/device/status */
export async function fetchSmsDeviceStatus(): Promise<SmsDeviceStatus> {
  return apiGet<SmsDeviceStatus>("/api/sms/device/status");
}

/** enable: فعال‌سازی — regenerate: بازتولید توکن — disable: غیرفعال‌سازی */
export async function setSmsDevice(action: "enable" | "regenerate" | "disable"): Promise<SmsDeviceStatus> {
  return apiPost<SmsDeviceStatus>("/api/sms/device/token", { action });
}

/** آدرس دانلود اسکریپت عامل گوشی (با توکن از پیش پرشده) */
export function smsDeviceAgentUrl(): string {
  return "/api/sms/device/agent";
}

// ---------------- تنظیمات پیامک (صفحهٔ تنظیمات) ----------------

/** پیکربندی پنل پیامک — کلید API فقط ماسک برمی‌گردد و هرگز کامل نمایش داده نمی‌شود */
export interface SmsPanelView {
  url: string;
  sender: string;
  apiKeySet: boolean;
  apiKeyMasked: string;
  source: "db" | "env" | "none";
}

/** وضعیت کامل پیامک سامانه — برای صفحهٔ تنظیمات */
export interface SmsSettingsStatus {
  mode: SmsMode;
  smsConfigured: boolean;
  panel: SmsPanelView;
  device: SmsDeviceStatus;
  today: { total: number; sent: number; failed: number };
}

export async function fetchSmsSettings(): Promise<SmsSettingsStatus> {
  return apiGet<SmsSettingsStatus>("/api/settings/sms");
}

/** ذخیرهٔ پیکربندی پنل پیامک — فیلد خالی یعنی پاک شدن؛ apiKey نامشخص یعنی بدون تغییر */
export async function updateSmsPanel(
  patch: { smsPanelUrl?: string | null; smsPanelApiKey?: string | null; smsPanelSender?: string | null },
): Promise<{ mode: SmsMode; panel: SmsPanelView }> {
  return apiPut<{ mode: SmsMode; panel: SmsPanelView }>("/api/settings/sms", patch);
}

export interface SmsTestResult {
  mode: SmsMode;
  status: string;
  recordId: string;
  ok?: boolean;
  providerMessageId?: string;
  error?: string;
  message?: string;
}

/** پیامک آزمایشی — نتیجهٔ واقعی ارسال (یا ثبت در صف پل دستگاه) */
export async function sendSmsTest(phone: string, message?: string): Promise<SmsTestResult> {
  return apiPost<SmsTestResult>("/api/settings/sms/test", { phone, message });
}

