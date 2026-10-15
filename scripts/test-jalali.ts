// تست الگوریتم جلالی (اجرا با bun)
import {
  toJalali,
  dateToKey,
  keyToDate,
  jalaliDow,
  addDaysKey,
  jalaliMonthLength,
  fmtJFull,
} from "../src/lib/jalali";

const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}: got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
};

eq("toJalali 2026-10-14", toJalali(new Date(2026, 9, 14)), { jy: 1405, jm: 7, jd: 22 });
eq("toJalali 2026-10-15", toJalali(new Date(2026, 9, 15)), { jy: 1405, jm: 7, jd: 23 });
eq("toJalali 2026-01-01", toJalali(new Date(2026, 0, 1)), { jy: 1404, jm: 10, jd: 11 });
eq("toJalali 2026-03-21", toJalali(new Date(2026, 2, 21)), { jy: 1405, jm: 1, jd: 1 });
eq("toJalali 2025-03-21", toJalali(new Date(2025, 2, 21)), { jy: 1404, jm: 1, jd: 1 });
eq("dateToKey", dateToKey(new Date(2026, 9, 14)), "1405-07-22");
eq("keyToDate roundtrip", keyToDate("1405-07-22").toISOString().slice(0, 10), "2026-10-14");
eq("jalaliDow چهارشنبه", jalaliDow(keyToDate("1405-07-22")), 4);
eq("addDaysKey -4", addDaysKey("1405-07-22", -4), "1405-07-18");
eq("addDaysKey +1", addDaysKey("1405-07-22", 1), "1405-07-23");
eq("addDaysKey مرز ماه", addDaysKey("1405-07-30", 1), "1405-08-01");
eq("addDaysKey مرز سال", addDaysKey("1404-12-29", 1), "1405-01-01");
eq("monthLen مهر", jalaliMonthLength(1405, 7), 30);
eq("monthLen آبان", jalaliMonthLength(1405, 8), 30);

