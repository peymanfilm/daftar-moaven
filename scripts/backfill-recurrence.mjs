// backfill یک‌باره: تولید نمونه‌های آینده برای رویدادهای تکراریِ موجود
//
// تا قبل از مکانیزم بسط سرور (createMeeting/updateMeeting)، تنظیمات تکرار فقط
// ذخیره می‌شد و هیچ نمونه‌ای ساخته نمی‌شد. این اسکریپت برای همهٔ ریشه‌های
// تکراریِ موجود، نمونه‌های آینده را می‌سازد (idempotent — اجرای تکراری امن است).
//
// اجرا: DATABASE_URL=... node scripts/backfill-recurrence.mjs

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const MAX_INSTANCES = 104;

// ---- همان الگوریتم src/server/services/meetings.ts (نسخهٔ JS) ----
const BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
const div = (a, b) => Math.trunc(a / b);
const mod = (a, b) => a - Math.trunc(a / b) * b;
function jalCal(jy) {
  let leapJ = -14, jp = BREAKS[0], jump = 0;
  for (let i = 1; i < BREAKS.length; i += 1) {
    const jm = BREAKS[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = jm;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const gy = jy + 621;
  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap, gy, march };
}
function g2d(gy, gm, gd) {
  let d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}
function j2d(jy, jm, jd) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1; k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
const toJalali = (date) => d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
const toGregorian = (jy, jm, jd) => {
  const g = d2g(j2d(jy, jm, jd));
  return new Date(g.gy, g.gm - 1, g.gd);
};
const jKey = (d) => `${d.jy}-${String(d.jm).padStart(2, "0")}-${String(d.jd).padStart(2, "0")}`;
const keyToDate = (key) => {
  const [jy, jm, jd] = key.split("-").map(Number);
  return toGregorian(jy, jm, jd);
};
const dateToKey = (date) => jKey(toJalali(date));
const addDaysKey = (key, days) => {
  const d = keyToDate(key);
  d.setDate(d.getDate() + days);
  return dateToKey(d);
};
const diffDaysKeys = (a, b) => Math.round((keyToDate(a).getTime() - keyToDate(b).getTime()) / 86400000);
const jalaliDow = (date) => (date.getDay() + 1) % 7;
function jalaliMonthLength(jy, jm) {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  let leapJ = -14, jp = BREAKS[0], jump = 0;
  for (let i = 1; i < BREAKS.length; i += 1) {
    const b = BREAKS[i]; jump = b - jp;
    if (jy < b) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4); jp = b;
  }
  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return leap === 0 ? 30 : 29;
}
const parseJKey = (key) => {
  const [jy, jm, jd] = key.split("-").map(Number);
  return { jy, jm, jd };
};

function recurrenceInstanceDateKeys(rootDateKey, rec) {
  const keys = [];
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
  let jy = start.jy, jm = start.jm, guard = 0;
  while (keys.length < budget && guard < 48) {
    guard += 1;
    jm += 1;
    if (jm > 12) { jm = 1; jy += 1; }
    if (dom > jalaliMonthLength(jy, jm)) continue;
    const key = `${jy}-${String(jm).padStart(2, "0")}-${String(dom).padStart(2, "0")}`;
    if (diffDaysKeys(key, rootDateKey) <= 0) continue;
    if (diffDaysKeys(key, horizon) > 0) break;
    keys.push(key);
  }
  return keys;
}

// ---- تبدیل تاریخ DB به کلید شمسی (مطابق src/server/date.ts) ----
function dateUTCToKey(date) {
  if (!date) return null;
  const local = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12);
  return dateToKey(local);
}
function keyToDateUTC(key) {
  const g = keyToDate(key);
  return new Date(Date.UTC(g.getFullYear(), g.getMonth(), g.getDate()));
}

// ---- backfill ----
function todayKeyTehran() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: process.env.APP_TIMEZONE?.trim() || "Asia/Tehran",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const get = (t) => Number(parts.find((x) => x.type === t)?.value ?? 0);
  return dateToKey(new Date(get("year"), get("month") - 1, get("day"), 12));
}

const roots = await prisma.meeting.findMany({
  where: { recurrence: { isNot: null } },
  include: {
    recurrence: true,
    owners: true,
    participants: true,
    required: true,
  },
});

const todayK = todayKeyTehran();
let created = 0;

for (const root of roots) {
  const rec = root.recurrence;
  const spec = {
    pattern: rec.pattern,
    daysOfWeek: Array.isArray(rec.daysOfWeek) ? rec.daysOfWeek : [],
    dayOfMonth: rec.dayOfMonth,
    endDate: rec.endDate ? dateUTCToKey(rec.endDate) : null,
    occurrences: rec.occurrences,
  };
  const rootDateKey = dateUTCToKey(root.date);
  const wanted = recurrenceInstanceDateKeys(rootDateKey, spec);

  // نمونه‌های موجود همین ریشه (برای idempotency)
  const existing = await prisma.meeting.findMany({
    where: { recurrenceOfId: root.id },
    select: { date: true, status: true },
  });
  const existingKeys = new Set(existing.map((e) => dateUTCToKey(e.date)));

  for (const k of wanted) {
    if (existingKeys.has(k)) continue;
    await prisma.meeting.create({
      data: {
        title: root.title,
        start: root.start,
        end: root.end,
        type: root.type,
        location: root.location,
        note: root.note,
        term: root.term,
        courseName: root.courseName,
        className: root.className,
        sessionNumber: root.sessionNumber,
        date: keyToDateUTC(k),
        locationId: root.locationId,
        missionId: root.missionId,
        status: "scheduled",
        createdById: root.createdById,
        recurrenceOfId: root.id,
        owners: { create: root.owners.map((o) => ({ userId: o.userId })) },
        participants: {
          create: root.participants.map((p) => ({
            userId: p.userId,
            status: p.status,
            ...(p.status === "pending" ? {} : { respondedAt: p.respondedAt ?? new Date() }),
          })),
        },
        required: { create: root.required.map((r) => ({ userId: r.userId })) },
      },
    });
    created += 1;
  }
  console.log(`ریشه «${root.title}» (${rootDateKey}) — ${wanted.length} نمونه لازم، ${existingKeys.size} موجود`);
}

console.log(`تمام — ${created} نمونهٔ جدید ساخته شد. (امروز: ${todayK})`);
await prisma.$disconnect();
