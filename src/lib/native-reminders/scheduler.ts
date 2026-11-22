// زمان‌بندی یادآورها و تعامل اعلان: همگام‌سازی کامل، لغو، تعویق، اعلان آزمایشی
// و شنوندهٔ ضربه/دکمه‌های اعلان.
// (بخشی از native-reminders — جدایش مسئولیت در بازآرایی P3؛ فقط جابجایی)

import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import {
  LocalNotifications,
  type LocalNotificationSchema,
  type PendingLocalNotificationSchema,
} from "@capacitor/local-notifications";
import { useApp } from "../store";
import { dateToKey } from "../jalali";
import { toFa } from "../format";
import { TYPE_STYLE } from "../constants";
import { isPrayerMeeting } from "../types";
import {
  BRAND_COLOR,
  CHANNEL_DIGEST,
  CHANNEL_EVENTS,
  EVENT_ACTION_TYPE,
  EVENT_GROUP,
  LARGE_ICON,
  SMALL_ICON,
  SNOOZE_MINUTES,
  TEST_NOTIFICATION_ID,
  type Item,
  type NotificationExtra,
  atMinutes,
  digestInbox,
  ensureChannels,
  hashId,
  meetingDetail,
  upcomingMeetings,
} from "./core";

/** همهٔ اعلان‌های زمان‌بندی‌شدهٔ فعلی را لغو می‌کند */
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

/**
 * همگام‌سازی کامل اعلان‌های سیستم با تقویم و تنظیمات فعلی.
 * خروجی: تعداد اعلان‌های زمان‌بندی‌شده (‎-1 = اجازهٔ اعلان داده نشده)
 */
export async function scheduleNativeReminders(): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;
  const { meetings, settings: st, assignments } = useApp.getState();
  const todayKey = dateToKey(new Date());
  const now = Date.now();

  // همیشه اول پاک‌سازی — حتی وقتی غیرفعال شده تا چیزی روی گوشی باقی نماند
  await cancelNativeReminders();

  if (!st.sysReminders) return 0;

  // اجازهٔ اعلان (اندروید ۱۳+ runtime)
  const perm = await LocalNotifications.checkPermissions()
    .catch(() => ({ display: "prompt" as const }));
  if (perm.display !== "granted") {
    const req = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" as const }));
    if (req.display !== "granted") return -1;
  }

  await ensureChannels();

  const items: Item[] = [];
  const usedIds = new Set<number>();
  const takeId = (key: string): number => {
    let id = hashId(key);
    while (usedIds.has(id)) id = (id + 1) % 2147483647;
    usedIds.add(id);
    return id;
  };

  // ۱) یادآور رویدادها: دقیقاً lead دقیقه قبل از شروع
  for (const m of upcomingMeetings(meetings, todayKey)) {
    const startMs = atMinutes(m.dateKey, m.start).getTime();
    const fireAt = startMs - st.reminderLead * 60000;
    if (fireAt <= now + 30000) continue; // گذشته یا خیلی نزدیک
    items.push({
      id: takeId(`mtg-${m.id}-${m.dateKey}-${fireAt}`),
      title: `${toFa(st.reminderLead)} دقیقه تا شروع`,
      body: m.title,
      largeBody: meetingDetail(m),
      summaryText: `کارساز • ${TYPE_STYLE[m.type]?.short ?? "رویداد"}`,
      channelId: CHANNEL_EVENTS,
      group: EVENT_GROUP,
      actionTypeId: EVENT_ACTION_TYPE,
      extra: { kind: "meeting", meetingId: m.id, dateKey: m.dateKey },
      at: new Date(fireAt),
    });
  }

  // ۲) خلاصهٔ برنامهٔ صبح: هر روز در ساعت تنظیم‌شده
  if (st.morningDigest) {
    const todayMeetings = meetings.filter(
      (m) => m.dateKey === todayKey && !isPrayerMeeting(m),
    );
    const dueAssignments = assignments.filter(
      (a) => a.status === "active" && a.deadlineDateKey === todayKey,
    );
    const inbox = digestInbox(todayMeetings, dueAssignments);
    items.push({
      id: takeId("digest-morning"),
      title: "برنامهٔ امروز شما",
      body:
        todayMeetings.length === 0 && dueAssignments.length === 0
          ? "امروز رویداد و تکلیف موعد‌داری ندارید."
          : `${toFa(todayMeetings.length)} رویداد و ${toFa(dueAssignments.length)} تکلیف موعددار برای امروز دارید.`,
      largeBody: inbox.length > 0 ? inbox.join("\n") : undefined,
      summaryText: "کارساز • خلاصهٔ روز",
      channelId: CHANNEL_DIGEST,
      extra: { kind: "digest" },
      everyDay: { hour: Math.floor(st.digestMin / 60), minute: st.digestMin % 60 },
    });
  }

  if (items.length === 0) return 0;

  await LocalNotifications.schedule({
    notifications: items.map((it) => ({
      id: it.id,
      title: it.title,
      body: it.body,
      largeBody: it.largeBody,
      summaryText: it.summaryText,
      channelId: it.channelId,
      group: it.group,
      actionTypeId: it.actionTypeId,
      extra: it.extra,
      inboxList: it.channelId === CHANNEL_DIGEST && it.largeBody ? it.largeBody.split("\n") : undefined,
      autoCancel: true,
      smallIcon: SMALL_ICON,
      largeIcon: LARGE_ICON,
      iconColor: BRAND_COLOR,
      schedule: it.at
        ? { at: it.at, allowWhileIdle: true }
        : { on: { hour: it.everyDay!.hour, minute: it.everyDay!.minute }, every: "day" as const, allowWhileIdle: true },
    })),
  });

  return items.length;
}

/** تعویق یک اعلان: همان محتوا، ۱۰ دقیقه بعد */
async function snoozeNotification(n: LocalNotificationSchema): Promise<void> {
  await LocalNotifications.schedule({
    notifications: [
      {
        id: n.id,
        title: n.title,
        body: n.body,
        largeBody: n.largeBody,
        summaryText: n.summaryText,
        channelId: n.channelId ?? CHANNEL_EVENTS,
        group: n.group,
        actionTypeId: n.actionTypeId,
        extra: n.extra,
        autoCancel: true,
        smallIcon: SMALL_ICON,
        largeIcon: LARGE_ICON,
        iconColor: BRAND_COLOR,
        schedule: { at: new Date(Date.now() + SNOOZE_MINUTES * 60000), allowWhileIdle: true },
      },
    ],
  }).catch(() => {});
}

/** اعلان آزمایشی — برای دیدن ظاهر اعلان روی گوشی (۴ ثانیه بعد) */
export async function sendTestNotification(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  const perm = await LocalNotifications.checkPermissions()
    .catch(() => ({ display: "prompt" as const }));
  if (perm.display !== "granted") {
    const req = await LocalNotifications.requestPermissions().catch(() => ({ display: "denied" as const }));
    if (req.display !== "granted") return false;
  }

  await ensureChannels();
  const { meetings, settings: st } = useApp.getState();
  const todayKey = dateToKey(new Date());
  const sample = meetings.find((m) => m.dateKey >= todayKey && !isPrayerMeeting(m));

  await LocalNotifications.schedule({
    notifications: [
      {
        id: TEST_NOTIFICATION_ID,
        // ⚠️ عنوان و متن باید بی‌ابهام «آزمایشی» باشد — وگرنه کاربر فکر می‌کند
        // یادآور واقعیِ رویدادِ بعدی به‌اشتباه همان لحظه شلیک شده است.
        title: `اعلان آزمایشی — ${toFa(st.reminderLead)} دقیقه تا شروع`,
        body: sample ? `نمونهٔ یادآور «${sample.title}» — اعلان آزمایشی است` : "نمونهٔ اعلان یادآور رویداد — اعلان آزمایشی",
        largeBody: sample
          ? `این اعلان آزمایشی است؛ یادآورهای واقعی سر وقت خودشان شلیک می‌شوند.\n${meetingDetail(sample)}`
          : "این یک اعلان آزمایشی است.\n۱۰:۰۰ تا ۱۱:۰۰ • سالن جلسات",
        summaryText: "کارساز • اعلان آزمایشی",
        channelId: CHANNEL_EVENTS,
        group: EVENT_GROUP,
        actionTypeId: EVENT_ACTION_TYPE,
        extra: sample
          ? { kind: "meeting", meetingId: sample.id, dateKey: sample.dateKey }
          : { kind: "digest" },
        autoCancel: true,
        smallIcon: SMALL_ICON,
        largeIcon: LARGE_ICON,
        iconColor: BRAND_COLOR,
        schedule: { at: new Date(Date.now() + 4000), allowWhileIdle: true },
      },
    ],
  }).catch(() => {});

  return true;
}

/**
 * آماده‌سازی اعلان‌های نیتیو: ثبت دکمه‌های اعلان و شنوندهٔ ضربه/عملیات.
 * خروجی: تابع پاک‌سازی.
 */
export function initNativeNotifications(
  onOpen?: (extra?: NotificationExtra) => void,
): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};

  LocalNotifications.registerActionTypes({
    types: [
      {
        id: EVENT_ACTION_TYPE,
        actions: [
          { id: "snooze", title: `${toFa(SNOOZE_MINUTES)} دقیقه دیگر` },
          { id: "dismiss", title: "بستن", destructive: true },
        ],
      },
    ],
  }).catch(() => {});

  const handle = LocalNotifications.addListener("localNotificationActionPerformed", (ev) => {
    if (ev.actionId === "snooze") {
      snoozeNotification(ev.notification).catch(() => {});
      return;
    }
    if (ev.actionId === "dismiss") return;
    // ضربهٔ معمولی روی اعلان
    onOpen?.(ev.notification.extra as NotificationExtra | undefined);
  });

  const offResume = watchResumeResync();

  return () => {
    offResume();
    handle.then((h) => h.remove()).catch(() => {});
  };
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
