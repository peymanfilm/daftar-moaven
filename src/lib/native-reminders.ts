// یادآور سیستمی اندروید — اعلان‌های محلی که حتی وقتی برنامه بسته است شلیک می‌شوند
//
// «زیباترین حالت» اعلان روی گوشی:
//   • کانال‌های مستقل با نام فارسی، اهمیت بالا، لرزش، نور و نمایش روی صفحهٔ قفل
//   • متن بزرگ (bigText) برای جزئیات کامل رویداد و سبک صندوقی (inbox) برای خلاصهٔ صبح
//   • گروه‌بندی اعلان‌های رویدادها تا به‌جای انبوه اعلان، یک بستهٔ مرتب دیده شود
//   • دکمه‌های «۱۰ دقیقه دیگر» و «بستن» روی خود اعلان
//   • ضربه روی اعلان → باز شدن مستقیم همان رویداد در برنامه
//
// معماری: هر بار که داده/تنظیمات تغییر می‌کند، کل اعلان‌های زمان‌بندی‌شده پاک
// و از نو ساخته می‌شوند (resync کامل) تا همیشه با تقویم واقعی سینک باشد.

import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import {
  LocalNotifications,
  type LocalNotificationSchema,
  type PendingLocalNotificationSchema,
} from "@capacitor/local-notifications";
import { useApp } from "./store";
import { addDaysKey, dateToKey, keyToDate } from "./jalali";
import { fmtTime, toFa } from "./format";
import { TYPE_STYLE } from "./constants";
import { isPrayerMeeting, type Assignment, type Meeting } from "./types";

/** کانال اعلان رویدادها (یادآور شروع) */
export const CHANNEL_EVENTS = "karsaz-events";
/** کانال اعلان خلاصهٔ صبحگاهی */
export const CHANNEL_DIGEST = "karsaz-digest";
/** کانال اعلان «رویداد جدید ثبت شد» — مهم‌ترین کانال، بلندترین اهمیت */
export const CHANNEL_NEW_EVENT = "karsaz-new-events";
/** رنگ برند — هم‌رنگ توکن cprimary در globals.css */
export const BRAND_COLOR = "#0f766e";

/** آیکون تک‌رنگ نوار وضعیت — با scripts/android-notification-icon.mjs ساخته می‌شود */
const SMALL_ICON = "ic_stat_karsaz";
/** لوگوی رنگی برنامه در سمت راست اعلان — با همان اسکریپت ساخته می‌شود */
const LARGE_ICON = "ic_large_karsaz";
/** شناسهٔ نوع عملیات برای دکمه‌های روی اعلان */
const EVENT_ACTION_TYPE = "karsaz-event";
/** گروه اعلان‌های رویدادها — باعث جمع‌شدن مرتب اعلان‌ها می‌شود */
const EVENT_GROUP = "karsaz-events-group";
/** دکمهٔ تعویق: چند دقیقه بعد دوباره یادآوری شود */
const SNOOZE_MINUTES = 10;
/** شناسهٔ ثابت اعلان آزمایشی */
const TEST_NOTIFICATION_ID = 987654321;

/** داده‌ای که با ضربه روی اعلان به برنامه می‌رسد */
export type NotificationExtra =
  | { kind: "meeting"; meetingId: string; dateKey: string }
  | { kind: "digest" };

type Item = {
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
function hashId(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  // بدون علامت -> بازهٔ int32 مثبت
  return (h >>> 0) % 2147483647;
}

/** ساخت Date از کلید تاریخ شمسی + دقیقه از نیمه‌شب (به وقت محلی) */
function atMinutes(dateKey: string, min: number): Date {
  const d = keyToDate(dateKey);
  d.setHours(Math.floor(min / 60), min % 60, 0, 0);
  return d;
}

/**
 * ساخت کانال‌ها با بهترین تنظیمات ممکن:
 * اهمیت ۵ (بالاترین) برای رویدادها، ۴ برای خلاصهٔ صبح، نمایش کامل روی صفحهٔ قفل.
 */
async function ensureChannels(): Promise<void> {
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
function meetingDetail(m: Meeting): string {
  const lines = [
    `${fmtTime(m.start)} تا ${fmtTime(m.end)} • ${m.location}`,
    TYPE_STYLE[m.type]?.short ?? "رویداد",
  ];
  const required = m.requiredParticipants?.length ?? 0;
  if (required > 0) lines.push(`${toFa(required)} نفر حضور اجباری`);
  if (m.courseName) lines.push(m.courseName);
  return lines.join("\n");
}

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

/** رویدادهای روزهای پیش‌رو (تا ۷ روز بعد) که ارزش یادآور دارند — نماز/اذان (دادهٔ قدیمی) حذف، بازدید لحاظ می‌شود */
function upcomingMeetings(meetings: Meeting[], todayKey: string): Meeting[] {
  const horizon = addDaysKey(todayKey, 7);
  return meetings.filter(
    (m) =>
      !isPrayerMeeting(m) &&
      m.dateKey >= todayKey &&
      m.dateKey <= horizon,
  );
}

/** خطوط صندوقی خلاصهٔ صبح — حداکثر ۵ سطر (محدودیت اندروید) */
function digestInbox(todayMeetings: Meeting[], dueAssignments: Assignment[]): string[] {
  const rows: string[] = [];
  for (const m of todayMeetings) rows.push(`${fmtTime(m.start)} • ${m.title}`);
  for (const a of dueAssignments) rows.push(`مهلت ${fmtTime(a.deadlineMin)} • ${a.title}`);
  return rows.slice(0, 5);
}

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
