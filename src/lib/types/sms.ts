// — بخشی از مدل داده‌های سامانه کارساز — جدایش دامنه‌ای (بازآرایی P3؛ فقط جابجایی)
// دامنهٔ پیامک: وضعیت پیام، یادآور پیامکی و گیرندهٔ پیش‌نمایش دعوت

/** وضعیت پیامک — تفکیک ثبت/پذیرش/ارسال/تحویل */
export type SmsStatus = "queued" | "submitted" | "sent" | "delivered" | "failed" | "cancelled";

export interface SmsMessage {
  id: string;
  meetingId?: string | null;
  meetingTitle: string;
  phone: string;
  message: string;
  kind: "invite" | "reminder" | "cancel" | "custom";
  status: SmsStatus;
  error?: string | null;
  scheduledFor?: number | null;
  sentAt?: number | null;
  deliveredAt?: number | null;
  createdAt: number;
}

export type SmsReminderKind = "hours_24" | "night_before" | "custom_minutes";

export interface SmsReminder {
  id: string;
  meetingId: string;
  kind: SmsReminderKind;
  nightHour?: number | null;
  leadMinutes?: number | null;
  /** timestamp دقیق ارسال (ms) */
  sendAt: number;
  status: "pending" | "dispatched" | "sent" | "failed" | "cancelled";
  error?: string | null;
}

/** گیرندهٔ پیامک (پیش‌نمایش دعوت) */
export interface SmsRecipient {
  key: string;
  name: string;
  phone: string | null;
  valid: boolean;
}
