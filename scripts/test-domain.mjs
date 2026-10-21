// آزمون واحد منطق دامنه — تقویم شمسی، زمان‌بندی (تداخل/وقت آزاد) و مهلت‌ها
//
// اجرا:  npm run test:domain
//        (معادل: node --import ./scripts/ts-loader.mjs scripts/test-domain.mjs)
//
// این آزمون‌ها مستقیماً ماژول‌های واقعی برنامه را import می‌کنند (نه کپی)،
// پس هر تغییر رفتاری در `src/lib/*` فوراً اینجا دیده می‌شود.

import test from "node:test";
import assert from "node:assert/strict";

import {
  toJalali,
  toGregorian,
  dateToKey,
  keyToDate,
  parseJKey,
  jKey,
  addDaysKey,
  diffDaysKeys,
  jalaliDow,
  jalaliMonthLength,
  isJalaliLeap,
  fmtJDate,
  fmtJFull,
} from "../src/lib/jalali.ts";
import { conflictsFor, findCommonFreeSlot } from "../src/lib/scheduling.ts";
import { minutesToDeadline, deadlineInfo, deadlineChipClass, needsDecision } from "../src/lib/deadlines.ts";

// ---------------------------------------------------------------------------
// سازندهٔ جلسهٔ آزمون — کمینهٔ فیلدهای لازم برای منطق زمان‌بندی
// ---------------------------------------------------------------------------
function meeting(over = {}) {
  return {
    id: "m1",
    title: "جلسهٔ آزمون",
    dateKey: "1405-07-22",
    start: 600, // ۱۰:۰۰
    end: 660, // ۱۱:۰۰
    type: "internal",
    owners: ["boss"],
    location: "سالن",
    bufferBefore: 0,
    bufferAfter: 0,
    participants: [],
    checklist: [],
    note: "",
    createdAt: 0,
    ...over,
  };
}

// ===========================================================================
// ۱) تقویم شمسی
// ===========================================================================

test("toJalali — تاریخ‌های مرجع", () => {
  assert.deepEqual(toJalali(new Date(2026, 9, 14)), { jy: 1405, jm: 7, jd: 22 });
  assert.deepEqual(toJalali(new Date(2026, 9, 15)), { jy: 1405, jm: 7, jd: 23 });
  assert.deepEqual(toJalali(new Date(2026, 2, 21)), { jy: 1405, jm: 1, jd: 1 });
  assert.deepEqual(toJalali(new Date(2025, 2, 21)), { jy: 1404, jm: 1, jd: 1 });
  assert.deepEqual(toJalali(new Date(2026, 0, 1)), { jy: 1404, jm: 10, jd: 11 });
});

test("toGregorian ↔ toJalali — رفت‌وبرگشت برای ۳۰ سال", () => {
  for (let jy = 1390; jy <= 1420; jy += 1) {
    for (const jm of [1, 3, 6, 9, 12]) {
      for (const jd of [1, 15, 29]) {
        if (jd > jalaliMonthLength(jy, jm)) continue;
        const g = toGregorian(jy, jm, jd);
        const back = toJalali(g);
        assert.deepEqual(
          back,
          { jy, jm, jd },
          `رفت‌وبرگشت شکست خورد برای ${jy}-${jm}-${jd}`,
        );
      }
    }
  }
});

test("dateToKey / keyToDate — رفت‌وبرگشت", () => {
  assert.equal(dateToKey(new Date(2026, 9, 14)), "1405-07-22");
  // توجه: keyToDate نیمه‌شب محلی می‌دهد؛ مقایسه باید بر پایهٔ اجزای محلی باشد
  // (toISOString به UTC تبدیل می‌کند و در منطقهٔ تهران یک روز عقب می‌افتد)
  const g = keyToDate("1405-07-22");
  assert.equal(`${g.getFullYear()}-${g.getMonth() + 1}-${g.getDate()}`, "2026-10-14");
  assert.equal(dateToKey(keyToDate("1405-07-22")), "1405-07-22");
});

test("parseJKey / jKey — رفت‌وبرگشت", () => {
  assert.deepEqual(parseJKey("1405-07-22"), { jy: 1405, jm: 7, jd: 22 });
  assert.equal(jKey({ jy: 1405, jm: 7, jd: 22 }), "1405-07-22");
  assert.equal(jKey(parseJKey("1404-01-05")), "1404-01-05");
});

test("addDaysKey — مرزهای ماه و سال", () => {
  assert.equal(addDaysKey("1405-07-22", 1), "1405-07-23");
  assert.equal(addDaysKey("1405-07-22", -4), "1405-07-18");
  assert.equal(addDaysKey("1405-07-30", 1), "1405-08-01");
  assert.equal(addDaysKey("1405-12-29", 1), "1406-01-01");
  assert.equal(addDaysKey("1404-12-29", 1), "1405-01-01");
  assert.equal(addDaysKey("1405-01-01", -1), "1404-12-29");
  assert.equal(addDaysKey("1405-07-22", 0), "1405-07-22");
});

test("diffDaysKeys — علامت و مقدار", () => {
  assert.equal(diffDaysKeys("1405-07-22", "1405-07-22"), 0);
  assert.equal(diffDaysKeys("1405-07-23", "1405-07-22"), 1);
  assert.equal(diffDaysKeys("1405-07-22", "1405-07-23"), -1);
  assert.equal(diffDaysKeys("1405-08-01", "1405-07-30"), 1);
  assert.equal(diffDaysKeys("1406-01-01", "1405-12-29"), 1);
});

test("jalaliDow — روزهای هفته (۰=شنبه)", () => {
  // ۱۴۰۵-۰۷-۲۲ چهارشنبه است
  assert.equal(jalaliDow(keyToDate("1405-07-22")), 4);
  // و روز بعد پنجشنبه
  assert.equal(jalaliDow(keyToDate("1405-07-23")), 5);
  // ۱۴۰۵-۰۱-۰۱ شنبه است
  assert.equal(jalaliDow(keyToDate("1405-01-01")), 0);
});

test("jalaliMonthLength — نیمهٔ اول ۳۱ روز، نیمهٔ دوم ۳۰ روز", () => {
  for (let jm = 1; jm <= 6; jm += 1) assert.equal(jalaliMonthLength(1405, jm), 31, `ماه ${jm}`);
  for (let jm = 7; jm <= 11; jm += 1) assert.equal(jalaliMonthLength(1405, jm), 30, `ماه ${jm}`);
  assert.equal(jalaliMonthLength(1405, 7), 30); // مهر
  assert.equal(jalaliMonthLength(1405, 8), 30); // آبان
  // اسفند در سال کبیسه ۳۰ و در غیرکبیسه ۲۹ روز است
  assert.equal(jalaliMonthLength(1403, 12), 30);
  assert.equal(jalaliMonthLength(1404, 12), 29);
});

test("isJalaliLeap — سال‌های کبیسهٔ شناخته‌شده", () => {
  assert.equal(isJalaliLeap(1403), true);
  assert.equal(isJalaliLeap(1404), false);
  assert.equal(isJalaliLeap(1408), true);
});

test("fmtJDate / fmtJFull — قالب‌بندی فارسی", () => {
  assert.equal(fmtJDate("1405-07-22"), "۲۲ مهر ۱۴۰۵");
  assert.equal(fmtJDate("1405-07-22", { withYear: false }), "۲۲ مهر");
  assert.equal(fmtJFull("1405-07-22"), "چهارشنبه ۲۲ مهر ۱۴۰۵");
});

// ===========================================================================
// ۲) زمان‌بندی — تداخل و وقت آزاد
// ===========================================================================

test("conflictsFor — جلسهٔ هم‌پوشان شناسایی می‌شود", () => {
  const m = meeting({ owners: ["boss"], participants: [{ personId: "boss", status: "accepted" }] });
  const found = conflictsFor([m], "boss", "1405-07-22", 630, 690); // ۱۰:۳۰–۱۱:۳۰
  assert.equal(found.length, 1);
});

test("conflictsFor — جلسهٔ بدون هم‌پوشانی نادیده گرفته می‌شود", () => {
  const m = meeting();
  const found = conflictsFor([m], "boss", "1405-07-22", 660, 720); // ۱۱:۰۰–۱۲:۰۰ (مرزی، بدون تداخل)
  assert.equal(found.length, 0);
});

test("conflictsFor — تاریخ متفاوت تداخل ندارد", () => {
  const m = meeting({ dateKey: "1405-07-23" });
  assert.equal(conflictsFor([m], "boss", "1405-07-22", 600, 660).length, 0);
});

test("conflictsFor — فرد غیرمرتبط تداخل ندارد", () => {
  const m = meeting({ owners: ["boss"], participants: [{ personId: "boss", status: "accepted" }] });
  assert.equal(conflictsFor([m], "sara", "1405-07-22", 600, 660).length, 0);
});

test("conflictsFor — بافر بازهٔ تداخل را بزرگ‌تر می‌کند", () => {
  const m = meeting({ bufferAfter: 30 }); // اشغال تا ۱۱:۳۰
  // جلسهٔ بعدی ۱۱:۰۰–۱۱:۱۵ بدون بافر خودش، داخل بافر جلسهٔ قبلی می‌افتد → تداخل
  assert.equal(conflictsFor([m], "boss", "1405-07-22", 660, 675).length, 1);
  // جلسهٔ ۱۱:۳۰–۱۲:۰۰ دقیقاً پس از بافر شروع می‌شود → بدون تداخل (مرزی)
  assert.equal(conflictsFor([m], "boss", "1405-07-22", 690, 720).length, 0);
  // اگر خودِ جلسهٔ درخواستی بافر پیش از شروع داشته باشد، ۱۱:۱۵ به ۱۱:۰۰ می‌رسد → تداخل
  assert.equal(conflictsFor([m], "boss", "1405-07-22", 675, 720, 15, 0).length, 1);
});

test("findCommonFreeSlot — اولین بازهٔ خالی مشترک", () => {
  const busy = meeting({ start: 600, end: 660 }); // ۱۰:۰۰–۱۱:۰۰
  const slot = findCommonFreeSlot([busy], ["boss"], "1405-07-22", 60, 480, 900);
  assert.deepEqual(slot, { start: 480, end: 540 }); // ۰۸:۰۰–۰۹:۰۰
});

test("findCommonFreeSlot — بازهٔ آزاد پس از جلسهٔ اشغال‌شده", () => {
  const busy = meeting({ start: 480, end: 540 }); // ۰۸:۰۰–۰۹:۰۰
  const slot = findCommonFreeSlot([busy], ["boss"], "1405-07-22", 60, 480, 900);
  assert.deepEqual(slot, { start: 540, end: 600 }); // ۰۹:۰۰–۱۰:۰۰
});

test("findCommonFreeSlot — اگر روز پر باشد null برمی‌گردد", () => {
  const full = meeting({ start: 480, end: 900 });
  assert.equal(findCommonFreeSlot([full], ["boss"], "1405-07-22", 60, 480, 900), null);
});

test("findCommonFreeSlot — بازه‌های پراکنده ادغام می‌شوند", () => {
  const a = meeting({ id: "a", start: 480, end: 540 });
  const b = meeting({ id: "b", start: 570, end: 600 });
  // ۰۹:۰۰–۰۹:۳۰ آزاد است (۳۰ دقیقه) — درخواست ۳۰ دقیقه‌ای باید همان را بدهد
  assert.deepEqual(findCommonFreeSlot([a, b], ["boss"], "1405-07-22", 30, 480, 900), {
    start: 540,
    end: 570,
  });
});

test("findCommonFreeSlot — اشتراک چند نفر", () => {
  const busyBoss = meeting({ id: "a", owners: ["boss"], start: 480, end: 540 });
  const busyOther = meeting({
    id: "b",
    owners: ["dg"],
    participants: [{ personId: "dg", status: "accepted" }],
    start: 540,
    end: 600,
  });
  // هر دو نفر باید آزاد باشند → اولین بازهٔ خالی از ۱۰:۰۰ شروع می‌شود
  assert.deepEqual(findCommonFreeSlot([busyBoss, busyOther], ["boss", "dg"], "1405-07-22", 60, 480, 900), {
    start: 600,
    end: 660,
  });
});

// ===========================================================================
// ۳) مهلت تکالیف
// ===========================================================================

const deadlineAt = (dateKey, deadlineMin) => ({ deadlineDateKey: dateKey, deadlineMin });

test("minutesToDeadline — مهلت آینده مثبت است", () => {
  const now = new Date(2026, 9, 14, 10, 0); // ۱۴۰۵-۰۷-۲۲ ساعت ۱۰:۰۰
  const min = minutesToDeadline(deadlineAt("1405-07-22", 12 * 60), now); // مهلت امروز ۱۲:۰۰
  assert.equal(min, 120);
});

test("minutesToDeadline — مهلت گذشته منفی است", () => {
  const now = new Date(2026, 9, 14, 10, 0);
  assert.equal(minutesToDeadline(deadlineAt("1405-07-21", 12 * 60), now), -1440 + 120);
});

test("deadlineInfo — برچسب روز و ساعت", () => {
  const now = new Date(2026, 9, 14, 10, 0);
  assert.equal(deadlineInfo(deadlineAt("1405-07-24", 10 * 60), now).text, "۲ روز مانده");
  assert.equal(deadlineInfo(deadlineAt("1405-07-23", 12 * 60), now).text, "۱ روز و ۲ ساعت مانده");
  assert.equal(deadlineInfo(deadlineAt("1405-07-22", 15 * 60), now).text, "۵ ساعت مانده");
});

test("deadlineInfo — لحن (tone) درست است", () => {
  const now = new Date(2026, 9, 14, 10, 0);
  assert.equal(deadlineInfo(deadlineAt("1405-07-24", 10 * 60), now).tone, "ok");
  assert.equal(deadlineInfo(deadlineAt("1405-07-22", 15 * 60), now).tone, "soon");
  assert.equal(deadlineInfo(deadlineAt("1405-07-20", 10 * 60), now).tone, "late");
});

test("deadlineInfo — تأخیر روز و ساعت", () => {
  const now = new Date(2026, 9, 14, 10, 0);
  assert.equal(deadlineInfo(deadlineAt("1405-07-20", 10 * 60), now).text, "۲ روز تاخیر");
  assert.equal(deadlineInfo(deadlineAt("1405-07-22", 8 * 60), now).text, "۲ ساعت تاخیر");
});

test("deadlineChipClass — کلاس هر لحن", () => {
  assert.match(deadlineChipClass("late"), /cdanger/);
  assert.match(deadlineChipClass("soon"), /cwarn/);
  assert.match(deadlineChipClass("ok"), /csuccess/);
});

test("needsDecision — فقط وضعیت‌های در انتظار تصمیم", () => {
  assert.equal(needsDecision("awaiting_ext"), true);
  assert.equal(needsDecision("awaiting_closure"), true);
  assert.equal(needsDecision("active"), false);
  assert.equal(needsDecision("archived"), false);
});
