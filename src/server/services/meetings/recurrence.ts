// منطق تکرار رویدادها و مهمانان — توابع خالص، از meetings.ts جدا شده (طرح تقسیم، ردیف ۲۲)
import type { ParticipantRole } from "@prisma/client";
import { meetingStartUTC } from "../../date";
import { addDaysKey, diffDaysKeys, jalaliDow, jalaliMonthLength, keyToDate, parseJKey } from "@/lib/jalali";
import { normalizeMobile } from "../../sms";
import type { CreateMeetingInput } from "../../validators";

export function dedupeGuests(
  guests: NonNullable<CreateMeetingInput["guests"]>,
): { name: string; position?: string | null; org?: string | null; mobile?: string | null; role?: ParticipantRole; contactId?: string | null }[] {
  const seen = new Set<string>();
  const out: { name: string; position?: string | null; org?: string | null; mobile?: string | null; role?: ParticipantRole; contactId?: string | null }[] = [];
  for (const g of guests) {
    const name = g.name.trim();
    if (!name) continue;
    const mobile = normalizeMobile(g.mobile);
    const key = `${name}::${mobile ?? ""}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      position: g.position?.trim() || null,
      org: g.org?.trim() || null,
      mobile,
      role: g.role,
      contactId: g.contactId ?? null,
    });
  }
  return out;
}

/** اعتبارسنجی واحدها و برگرداندن شناسه‌های معتبر */

const MAX_INSTANCES = 104;

export type RecurrenceSpec = {
  pattern: "weekly" | "monthly";
  daysOfWeek?: number[];
  dayOfMonth?: number | null;
  endDate?: string | null;
  occurrences?: number | null;
};

/**
 * تاریخ‌های شمسی «نمونه‌های آینده» یک رویداد تکراری — از روز بعد از ریشه تا
 * پایان تکرار/تعداد. ریشه خودش نمونهٔ اول است و در خروجی نمی‌آید.
 *
 * • weekly: هر روز هفتهٔ انتخاب‌شده (۰=شنبه … ۶=جمعه)
 * • monthly: روز مشخص هر ماه (ماهی که آن روز را ندارد رد می‌شود)
 * • بدون endDate/occurrences: پیش‌فرض تا یک سال، حداکثر MAX_INSTANCES نمونه
 */
export function recurrenceInstanceDateKeys(rootDateKey: string, rec: RecurrenceSpec): string[] {
  const keys: string[] = [];
  const horizon = rec.endDate ?? addDaysKey(rootDateKey, 370);
  const budget = rec.occurrences ? Math.max(0, rec.occurrences - 1) : MAX_INSTANCES;

  if (rec.pattern === "weekly") {
    const days = Array.from(new Set(rec.daysOfWeek ?? [])).sort((a, b) => a - b);
    if (days.length === 0) return keys;
    let k = addDaysKey(rootDateKey, 1);
    let guard = 0;
    while (keys.length < budget && guard < 800) {
      guard += 1;
      if (diffDaysKeys(k, horizon) > 0) break;
      if (days.includes(jalaliDow(keyToDate(k)))) keys.push(k);
      k = addDaysKey(k, 1);
    }
    return keys;
  }

  const dom = rec.dayOfMonth ?? null;
  if (!dom) return keys;
  const start = parseJKey(rootDateKey);
  let jy = start.jy;
  let jm = start.jm;
  let guard = 0;
  while (keys.length < budget && guard < 48) {
    guard += 1;
    jm += 1;
    if (jm > 12) {
      jm = 1;
      jy += 1;
    }
    if (dom > jalaliMonthLength(jy, jm)) continue;
    const key = `${jy}-${String(jm).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
    if (diffDaysKeys(key, rootDateKey) <= 0) continue;
    if (diffDaysKeys(key, horizon) > 0) break;
    keys.push(key);
  }
  return keys;
}

/** لیست رویدادها — به‌صورت پیش‌فرض لغوشده‌ها حذف می‌شوند (حفظ تاریخچه در دیتابیس) */

export type ReminderSpec = {
  kind: "hours_24" | "night_before" | "custom_minutes";
  nightHour?: number | null;
  leadMinutes?: number | null;
};

/** زمان دقیق ارسال یادآوری (UTC) بر اساس تنظیم و زمان جلسه */
export function computeReminderSendAt(
  spec: ReminderSpec,
  dateKey: string,
  startMin: number,
): Date {
  const startUtc = meetingStartUTC(dateKey, startMin);
  if (spec.kind === "hours_24") {
    return new Date(startUtc.getTime() - 24 * 60 * 60000);
  }
  if (spec.kind === "night_before") {
    // «شب قبل در ساعت مشخص» — ساعت مشخص به وقت تهران، در ۲۴ ساعت منتهی به جلسه
    const hourMin = spec.nightHour ?? 18 * 60;
    // نیمه‌شب تهرانِ روز جلسه به UTC = startUtc − startMin دقیقه
    const midnightUtcMs = startUtc.getTime() - startMin * 60000;
    const sendUtc = midnightUtcMs - 24 * 60 * 60000 + hourMin * 60000;
    // هرگز بعد از شروع جلسه ارسال نشود
    return new Date(Math.min(sendUtc, startUtc.getTime() - 60 * 60000));
  }
  const lead = Math.max(0, spec.leadMinutes ?? 60);
  return new Date(startUtc.getTime() - lead * 60000);
}

/** بازمحاسبهٔ sendAt یادآوری‌های در صف پس از تغییر زمان جلسه */
