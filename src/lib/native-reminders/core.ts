// هستهٔ یادآور سیستمی اندروید: کانال‌ها، آیکون‌ها، انواع پایه و ابزارهای مشترک.
// (بخشی از native-reminders — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)
// زمان‌بندی در scheduler.ts و اعلان «رویداد جدید» در new-events.ts است.

import { LocalNotifications } from "@capacitor/local-notifications";
import { addDaysKey, keyToDate } from "../jalali";
import { fmtTime, toFa } from "../format";
import { TYPE_STYLE } from "../constants";
import { isPrayerMeeting, type Assignment, type Meeting } from "../types";

/** کانال اعلان رویدادها (یادآور شروع) */
export const CHANNEL_EVENTS = "karsaz-events";
/** کانال اعلان خلاصهٔ صبحگاهی */
export const CHANNEL_DIGEST = "karsaz-digest";
/** کانال اعلان «رویداد جدید ثبت شد» — مهم‌ترین کانال، بلندترین اهمیت */
export const CHANNEL_NEW_EVENT = "karsaz-new-events";
/** رنگ برند — هم‌رنگ توکن cprimary در globals.css */
export const BRAND_COLOR = "#0f766e";

/** آیکون تک‌رنگ نوار وضعیت — با scripts/android-notification-icon.mjs ساخته می‌شود */
export const SMALL_ICON = "ic_stat_karsaz";
/** لوگوی رنگی برنامه در سمت راست اعلان — با همان اسکریپت ساخته می‌شود */
export const LARGE_ICON = "ic_large_karsaz";
/** شناسهٔ نوع عملیات برای دکمه‌های روی اعلان */
export const EVENT_ACTION_TYPE = "karsaz-event";
/** گروه اعلان‌های رویدادها — باعث جمع‌شدن مرتب اعلان‌ها می‌شود */
export const EVENT_GROUP = "karsaz-events-group";
/** دکمهٔ تعویق: چند دقیقه بعد دوباره یادآوری شود */
export const SNOOZE_MINUTES = 10;
/** شناسهٔ ثابت اعلان آزمایشی */
export const TEST_NOTIFICATION_ID = 987654321;

/** داده‌ای که با ضربه روی اعلان به برنامه می‌رسد */
export type NotificationExtra =
  | { kind: "meeting"; meetingId: string; dateKey: string }
  | { kind: "digest" };

export type Item = {
  id: number;
  title: string;
  body: string;
  largeBody?: string;
  summaryText?: string;
  channelId: string;
  group?: string;
  actionTypeId?: string;
  extra?: NotificationExtra;
  at?: Date;
  everyDay?: { hour: number; minute: number };
};

/** هش پایدار رشته به int32 — شناسهٔ اعلان باید عدد ۳۲ بیتی باشد */
export function hashId(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // بدون علامت -> بازهٔ int32 مثبت
  return (h >>> 0) % 2147483647;
}

/** ساخت Date از کلید تاریخ شمسی + دقیقه از نیمه‌شب (به وقت محلی) */
export function atMinutes(dateKey: string, min: number): Date {
  const d = keyToDate(dateKey);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
}

/**
 * ساخت کانال‌ها با بهترین تنظیمات ممکن:
 * اهمیت ۵ (بالاترین) برای رویدادها، ۴ برای خلاصهٔ صبح، نمایش کامل روی صفحهٔ قفل.
 */
export async function ensureChannels(): Promise<void> {
  const channels = [
    {
      id: CHANNEL_NEW_EVENT,
      name: "رویدادهای جدید",
      description: "اعلان فوری هنگام ثبت رویداد جدید توسط دفتر یا معاونت",
      importance: 5 as const,
    },
    {
      id: CHANNEL_EVENTS,
      name: "یادآور رویدادها",
      description: "یادآوری شروع جلسه‌ها و رویدادها، حتی وقتی برنامه بسته است",
      importance: 5 as const,
    },
    {
      id: CHANNEL_DIGEST,
      name: "خلاصهٔ برنامهٔ روز",
      description: "خلاصهٔ صبحگاهی رویدادها و تکالیف دارای مهلت",
      importance: 4 as const,
    },
  ];

  for (const c of channels) {
    await LocalNotifications.createChannel({
      ...c,
      visibility: 1, // نمایش کامل روی صفحهٔ قفل
      vibration: true,
      lights: true,
      lightColor: BRAND_COLOR,
    }).catch(() => {}); // کانال تکراری → خطا را نادیده بگیر
  }
}

/** جزئیات کامل رویداد برای متن بزرگ اعلان */
export function meetingDetail(m: Meeting): string {
  const lines = [
    `${fmtTime(m.start)} تا ${fmtTime(m.end)} • ${m.location}`,
    TYPE_STYLE[m.type]?.short ?? "رویداد",
  ];
  const required = m.requiredParticipants?.length ?? 0;
  if (required > 0) lines.push(`${toFa(required)} نفر حضور اجباری`);
  if (m.courseName) lines.push(m.courseName);
  return lines.join("\n");
}

/** رویدادهای روزهای پیش‌رو (تا ۷ روز بعد) که ارزش یادآور دارند — نماز/اذان (دادهٔ قدیمی) حذف، بازدید لحاظ می‌شود */
export function upcomingMeetings(meetings: Meeting[], todayKey: string): Meeting[] {
  const horizon = addDaysKey(todayKey, 7);
  return meetings.filter(
    (m) =>
      !isPrayerMeeting(m) &&
      m.dateKey >= todayKey &&
      m.dateKey <= horizon,
  );
}

/** خطوط صندوقی خلاصهٔ صبح — حداکثر ۵ سطر (محدودیت اندروید) */
export function digestInbox(todayMeetings: Meeting[], dueAssignments: Assignment[]): string[] {
  const rows: string[] = [];
  for (const m of todayMeetings) rows.push(`${fmtTime(m.start)} • ${m.title}`);
  for (const a of dueAssignments) rows.push(`مهلت ${fmtTime(a.deadlineMin)} • ${a.title}`);
  return rows.slice(0, 5);
}
