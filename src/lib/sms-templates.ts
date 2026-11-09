// قالب پیام‌های پیامکی رویداد — مشترک وب/موبایل/سرور
//
// همین توابع برای «پیش‌نمایش» سمت کلاینت و «ارسال» سمت سرور استفاده می‌شوند
// تا متن نمایش‌داده‌شده به کاربر دقیقاً همان متنی باشد که ارسال می‌شود.

import { fmtJDateLong, meetingStartMs } from "./jalali";
import { fmtTime, toFa } from "./format";
import type { ReminderInput } from "./types";

export interface SmsMeetingInfo {
  title: string;
  dateKey: string;
  start: number;
  location: string;
  locationAddress?: string | null;
}

/** قالب دعوت‌نامه: عنوان، تاریخ، ساعت و مکان */
export function buildInviteMessage(m: SmsMeetingInfo): string {
  const lines = [
    `دعوت به جلسه: «${m.title}»`,
    `زمان: ${fmtJDateLong(m.dateKey)} ساعت ${fmtTime(m.start)}`,
    `مکان: ${m.location}${m.locationAddress ? ` — ${m.locationAddress}` : ""}`,
  ];
  return lines.join("\n");
}

/** قالب اطلاع‌رسانی لغو — درج علت فقط با تأیید و پیش‌نمایش کاربر */
export function buildCancelMessage(
  m: SmsMeetingInfo,
  opts: { reason?: string | null; includeReason?: boolean },
): string {
  const lines = [
    `جلسه «${m.title}» در تاریخ ${fmtJDateLong(m.dateKey)} ساعت ${fmtTime(m.start)} لغو شد.`,
  ];
  if (opts.includeReason && opts.reason?.trim()) {
    lines.push(`علت: ${opts.reason.trim()}`);
  }
  return lines.join("\n");
}

/** قالب یادآوری زمان‌بندی‌شده (ارسال توسط زمان‌بند سرور) */
export function buildReminderMessage(m: SmsMeetingInfo): string {
  return [
    `یادآوری جلسه: «${m.title}»`,
    `امروز ساعت ${fmtTime(m.start)} — مکان: ${m.location}`,
  ].join("\n");
}

/** خلاصهٔ وضعیت پیامک برای نمایش فارسی */
export const SMS_STATUS_LABEL: Record<string, string> = {
  queued: "در صف ارسال",
  submitted: "در حال ارسال",
  sent: "ارسال‌شده",
  delivered: "تحویل‌شده",
  failed: "ناموفق",
  cancelled: "لغوشده",
  duplicate: "تکراری — ارسال نشد",
};

/** برچسب وضعیت یادآوری پیامکی */
export const REMINDER_STATUS_LABEL: Record<string, string> = {
  pending: "زمان‌بندی‌شده",
  dispatched: "در صف دستگاه",
  sent: "ارسال‌شده",
  failed: "ناموفق",
  cancelled: "لغوشده",
};

export const SMS_KIND_LABEL: Record<string, string> = {
  invite: "دعوت‌نامه",
  reminder: "یادآوری",
  cancel: "لغو",
  custom: "سفارشی",
};

/** تعداد کاراکتر پیامک — هر بخش ۷۰ کاراکتر (فارسی یونیکد) */
export function smsPartsCount(message: string): number {
  return Math.max(1, Math.ceil(message.length / 70));
}

/** برچسب فارسی نقش فرد در جلسه */
export const PARTICIPANT_ROLE_LABEL: Record<string, string> = {
  chair: "رئیس جلسه",
  secretary: "دبیر جلسه",
  member: "عضو",
  guest: "مهمان",
};

/** برچسب فارسی نوع وعدهٔ غذایی */
export const MEAL_TYPE_LABEL: Record<string, string> = {
  breakfast: "صبحانه",
  lunch: "ناهار",
  dinner: "شام",
  other: "سایر",
};

/** برچسب فارسی گزینه‌های یادآوری */
export const REMINDER_KIND_LABEL: Record<string, string> = {
  hours_24: "۲۴ ساعت قبل",
  night_before: "شب قبل",
  custom_minutes: "دلخواه",
};

/**
 * زمان دقیق ارسال یادآوری (برای نمایش پیش از تأیید) — همان فرمول سرور
 * با مبنای ساعت محلی دستگاه (کاربران در منطقهٔ زمانی تهران‌اند).
 */
export function computeReminderSendAtMs(
  item: ReminderInput,
  dateKey: string,
  startMin: number,
): number {
  const startMs = meetingStartMs(dateKey, startMin);
  if (item.kind === "hours_24") return startMs - 24 * 60 * 60000;
  if (item.kind === "night_before") {
    const midnightMs = startMs - startMin * 60000;
    return Math.min(midnightMs - 24 * 60 * 60000 + item.nightHour * 60000, startMs - 60 * 60000);
  }
  return startMs - Math.max(0, item.leadMinutes ?? 60) * 60000;
}

export { toFa };
