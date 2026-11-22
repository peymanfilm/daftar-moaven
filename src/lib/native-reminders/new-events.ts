// اعلان فوری «رویداد جدید ثبت شد» — زیرسیستم کشف رویدادهای تازه.
// (بخشی از native-reminders — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)

import { Capacitor } from "@capacitor/core";
import { LocalNotifications, type LocalNotificationSchema } from "@capacitor/local-notifications";
import { useApp } from "../store";
import { dateToKey } from "../jalali";
import { toFa } from "../format";
import { TYPE_STYLE } from "../constants";
import { isPrayerMeeting } from "../types";
import {
  BRAND_COLOR,
  CHANNEL_NEW_EVENT,
  EVENT_ACTION_TYPE,
  EVENT_GROUP,
  LARGE_ICON,
  SMALL_ICON,
  ensureChannels,
  hashId,
  meetingDetail,
} from "./core";

/**
 * اعلان فوری «رویداد جدید ثبت شد» — با هر همگام‌سازی داده، رویدادهای تازه
 * (که دستگاه هنوز ندیده) کشف و بلافاصله اعلان زیبا می‌گیرند.
 *
 * «حتی وقتی برنامه بسته است»: یادآور شروعِ همین رویدادهای جدید هم در همان
 * لحظه به‌صورت سیستمی زمان‌بندی می‌شود (scheduleNativeReminders در همان
 * مسیر فراخوانی می‌شود) و اندروید آن را در زمان مقرر، حتی با برنامهٔ بسته،
 * شلیک می‌کند.
 *
 * مکانیزم: فهرست شناسه‌های دیده‌شده در localStorage (به‌ازای هر کاربر) نگه داشته
 * می‌شود؛ اولین بار فقط ثبت می‌کنیم (بدون اسپم)، دفعات بعد تفاوت = رویداد جدید.
 */
const SEEN_KEY = "karsaz-seen-meeting-ids";
const SEEN_LIMIT = 600;
const NEW_EVENT_ID_BASE = 910000000;

function loadSeenIds(userId: string): string[] {
  try {
    const raw = localStorage.getItem(`${SEEN_KEY}:${userId}`);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

function saveSeenIds(userId: string, ids: string[]): void {
  try {
    localStorage.setItem(`${SEEN_KEY}:${userId}`, JSON.stringify(ids.slice(-SEEN_LIMIT)));
  } catch {
    /* حافظهٔ پر — اعلان رویداد جدید در این دستگاه غیرفعال می‌ماند */
  }
}

/**
 * کشف رویدادهای تازه و اعلان فوری هرکدام.
 * خروجی: تعداد اعلان‌های «رویداد جدید» شلیک‌شده (‎-1 = اجازهٔ اعلان داده نشده)
 */
export async function notifyNewMeetings(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const { meetings, me } = useApp.getState();
  if (!me?.id || meetings.length === 0) return 0;

  const seen = new Set(loadSeenIds(me.id));
  const firstRun = seen.size === 0;

  const todayKey = dateToKey(new Date());
  // رویدادهای تازهٔ آینده — همان معیار ارزش یادآور (نماز/اذان قدیمی حذف، بازدید لحاظ می‌شود)
  const fresh = meetings.filter(
    (m) =>
      (m.status ?? "scheduled") === "scheduled" &&
      m.dateKey >= todayKey &&
      !isPrayerMeeting(m) &&
      !seen.has(m.id),
  );

  // ثبت همهٔ شناسه‌های دیده‌شده (فعلی + تازه‌ها) — برش انتها برای جلوگیری از رشد بی‌کران
  const allIds = meetings.map((m) => m.id);
  const merged = Array.from(new Set([...allIds, ...fresh.map((m) => m.id)]));
  saveSeenIds(me.id, merged);

  if (firstRun || fresh.length === 0) return 0; // اولین اجرا: بدون اسپم

  const perm = await LocalNotifications.checkPermissions()
    .catch(() => ({ display: "prompt" as const }));
  if (perm.display !== "granted") {
    const req = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" as const }));
    if (req.display !== "granted") return -1;
  }

  await ensureChannels();

  // حداکثر ۵ اعلان منفرد؛ بیشتر از آن = یک اعلان خلاصهٔ مرتب
  const batch = fresh.slice(0, 5);
  const notifications: LocalNotificationSchema[] = batch.map((m, i) => ({
    id: NEW_EVENT_ID_BASE + (hashId(m.id) % 800000),
    title: "رویداد جدید ثبت شد",
    body: m.title,
    largeBody: meetingDetail(m),
    summaryText: `کارساز • ${TYPE_STYLE[m.type]?.short ?? "رویداد"}`,
    channelId: CHANNEL_NEW_EVENT,
    group: EVENT_GROUP,
    actionTypeId: EVENT_ACTION_TYPE,
    extra: { kind: "meeting", meetingId: m.id, dateKey: m.dateKey },
    autoCancel: true,
    smallIcon: SMALL_ICON,
    largeIcon: LARGE_ICON,
    iconColor: BRAND_COLOR,
    schedule: { at: new Date(Date.now() + 1500 + i * 400), allowWhileIdle: true },
  }));
  if (fresh.length > 5) {
    notifications.push({
      id: NEW_EVENT_ID_BASE + 999999,
      title: "رویدادهای جدید ثبت شد",
      body: `${toFa(fresh.length)} رویداد جدید برای شما ثبت شد — در برنامه ببینید`,
      summaryText: "کارساز • رویدادهای جدید",
      channelId: CHANNEL_NEW_EVENT,
      extra: { kind: "digest" },
      autoCancel: true,
      smallIcon: SMALL_ICON,
      largeIcon: LARGE_ICON,
      iconColor: BRAND_COLOR,
      schedule: { at: new Date(Date.now() + 1500), allowWhileIdle: true },
    });
  }

  await LocalNotifications.schedule({ notifications }).catch(() => {});
  return batch.length;
}
