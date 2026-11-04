// یادآور سیستمی اندروید — اعلان‌های محلی که حتی وقتی برنامه بسته است شلیک می‌شوند
// معماری: هر بار که داده‌ها/تنظیمات تغییر می‌کند، کل اعلان‌های زمان‌بندی‌شده
// پاک و از نو ساخته می‌شوند (resync کامل)؛ تا همیشه با تقویم واقعی سینک باشد.

import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import {
  LocalNotifications,
  type PendingLocalNotificationSchema,
} from "@capacitor/local-notifications";
import { useApp } from "./store";
import { addDaysKey, dateToKey, keyToDate } from "./jalali";
import { toFa } from "./format";
import type { Meeting } from "./types";

export const REMINDER_CHANNEL = "reminders";

/** هش پایدار رشته به int32 — شناسه اعلان باید عدد ۳۲ بیتی باشد */
function hashId(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // بدون علامت -> بازه int32 مثبت
  return (h >>> 0) % 2147483647;
}

/** ساخت Date از کلید تاریخ شمسی + دقیقه از نیمه‌شب (به وقت محلی) */
function atMinutes(dateKey: string, min: number): Date {
  const d = keyToDate(dateKey);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
}

async function ensureChannel(): Promise<void> {
  await LocalNotifications.createChannel({
    id: REMINDER_CHANNEL,
    name: "یادآور رویدادها و برنامه",
    description: "اعلان یادآور رویدادها حتی وقتی برنامه بسته است",
    importance: 4, // Importance.High
    vibration: true,
    visibility: 1, // public روی صفحه قفل
  }).catch(() => {}); // اگر کانال قبلاً ساخته شده، خطا را نادیده بگیر
}

/** همه اعلان‌های زمان‌بندی‌شده فعلی را لغو می‌کند */
export async function cancelNativeReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const pending = await LocalNotifications.getPending()
    .then((r) => r.notifications as PendingLocalNotificationSchema[])
    .catch(() => [] as PendingLocalNotificationSchema[]);
  if (pending.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.map((p) => ({ id: p.id })),
    }).catch(() => {});
  }
}

/** رویدادها روزهای پیش‌رو (تا ۷ روز بعد) که ارزش یادآور دارند */
function upcomingMeetings(meetings: Meeting[], todayKey: string): Meeting[] {
  const horizon = addDaysKey(todayKey, 7);
  return meetings.filter(
    (m) =>
      m.type !== "internal_training" &&
      m.dateKey >= todayKey &&
      m.dateKey <= horizon,
  );
}

/**
 * همگام‌سازی کامل اعلان‌های سیستم با تقویم و تنظیمات فعلی.
 * خروجی: تعداد اعلان‌های زمان‌بندی‌شده (‎-1 = اجازه اعلان داده نشده)
 */
export async function scheduleNativeReminders(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const { meetings, settings: st, assignments } = useApp.getState();
  const todayKey = dateToKey(new Date());
  const now = Date.now();

  // همیشه اول پاک‌سازی — حتی وقتی غیرفعال شده تا چیزی روی گوشی باقی نماند
  await cancelNativeReminders();

  if (!st.sysReminders) return 0;

  // اجازه اعلان (اندروید ۱۳+ runtime)
  const perm = await LocalNotifications.checkPermissions()
    .catch(() => ({ display: "prompt" as const }));
  if (perm.display !== "granted") {
    const req = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" as const }));
    if (req.display !== "granted") return -1;
  }

  await ensureChannel();

  type Item = {
    id: number;
    title: string;
    body: string;
    at?: Date;
    everyDay?: { hour: number; minute: number };
  };
  const items: Item[] = [];
  const usedIds = new Set<number>();
  const takeId = (key: string): number => {
    let id = hashId(key);
    while (usedIds.has(id)) id = (id + 1) % 2147483647;
    usedIds.add(id);
    return id;
  };

  // ۱) یادآور رویدادها: lead دقیقه قبل از شروع
  for (const m of upcomingMeetings(meetings, todayKey)) {
    const startMs = atMinutes(m.dateKey, m.start).getTime();
    const fireAt = startMs - st.reminderLead * 60000;
    if (fireAt <= now + 30000) continue; // گذشته یا خیلی نزدیک
    items.push({
      id: takeId(`mtg-${m.id}-${m.dateKey}-${fireAt}`),
      title: `${toFa(st.reminderLead)} دقیقه تا رویداد`,
      body: `${m.title} — ساعت ${toFa(Math.floor(m.start / 60))}:${toFa(String(m.start % 60).padStart(2, "0"))}، ${m.location}`,
      at: new Date(fireAt),
    });
  }

  // ۲) خلاصه برنامه صبح: هر روز در ساعت تنظیم‌شده
  if (st.morningDigest) {
    const h = Math.floor(st.digestMin / 60);
    const minute = st.digestMin % 60;
    const todayMeetings = meetings.filter(
      (m) => m.dateKey === todayKey && m.type !== "internal_training",
    );
    const dueAssignments = assignments.filter(
      (a) => a.status === "active" && a.deadlineDateKey === todayKey,
    );
    items.push({
      id: takeId("digest-morning"),
      title: "برنامه امروز",
      body:
        todayMeetings.length === 0 && dueAssignments.length === 0
          ? "امروز رویداد و تکلیف موعدداری ندارید."
          : `${toFa(todayMeetings.length)} رویداد و ${toFa(dueAssignments.length)} تکلیف موعددار برای امروز دارید.`,
      everyDay: { hour: h, minute },
    });
  }

  if (items.length === 0) return 0;

  await LocalNotifications.schedule({
    notifications: items.map((it) => ({
      id: it.id,
      title: it.title,
      body: it.body,
      channelId: REMINDER_CHANNEL,
      schedule: it.at
        ? { at: it.at, allowWhileIdle: true }
        : { on: { hour: it.everyDay!.hour, minute: it.everyDay!.minute }, every: "day" as const, allowWhileIdle: true },
      smallIcon: "ic_launcher",
      largeIcon: undefined,
    })),
  });

  return items.length;
}

/** با هر بازگشت به برنامه (resume) تقویم دوباره سینک می‌شود */
export function watchResumeResync(): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  let removed: (() => void) | undefined;
  CapApp.addListener("resume", () => {
    scheduleNativeReminders().catch(() => {});
  })
    .then((h) => {
      removed = () => h.remove();
    })
    .catch(() => {});
  return () => removed?.();
}
