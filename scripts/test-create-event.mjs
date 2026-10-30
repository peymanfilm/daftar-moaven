// ============================================================================
// آزمون جامع ماژول «ثبت رویداد جدید» (جلسه) — پوشش همهٔ گزینه‌ها و حالت‌ها
//
// اجرا:
//   node --no-warnings --import ./scripts/ts-loader.mjs scripts/test-create-event.mjs [baseUrl]
//
// پیش‌نیاز: سرور dev بالا باشد (پیش‌فرض http://localhost:3000)
//
// این آزمون همان مسیری را می‌زند که صفحهٔ «ثبت رویداد جدید» در اپ موبایل و
// دیالوگ «ثبت جلسه» در پنل ادمین طی می‌کنند: POST /api/meetings
// سپس رکوردهای آزمایشی با Prisma حذف می‌شوند تا تقویم دست‌نخورده بماند.
// ============================================================================

import { dateToKey, addDaysKey } from "../src/lib/jalali.ts";
import { PrismaClient } from "@prisma/client";

const BASE = process.argv[2] ?? "http://localhost:3000";
const prisma = new PrismaClient();

let pass = 0;
let fail = 0;
const createdIds = [];

function check(label, ok, detail = "") {
  if (ok) {
    pass += 1;
    console.log(`  \u2714 ${label}${detail ? ` \u2014 ${detail}` : ""}`);
  } else {
    fail += 1;
    console.log(`  \u2716 ${label}${detail ? ` \u2014 ${detail}` : ""}`);
  }
}

function section(t) {
  console.log(`\n=== ${t} ===`);
}

/** نشست سبک با کوکی‌جار دستی */
class Session {
  constructor() {
    this.cookies = new Map();
  }
  header() {
    return [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  absorb(res) {
    for (const raw of res.headers.getSetCookie?.() ?? []) {
      const [pair] = raw.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "" || value === "deleted") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }
  async req(path, method = "GET", body) {
    const headers = {};
    const cookie = this.header();
    if (cookie) headers.cookie = cookie;
    if (body !== undefined) headers["content-type"] = "application/json";
    const res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    this.absorb(res);
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* پاسخ غیر-JSON */
    }
    return { status: res.status, json, text };
  }
}

async function loginAny(usernames, password = "1234") {
  for (const username of usernames) {
    const s = new Session();
    const r = await s.req("/api/auth/verify", "POST", { username, password });
    if (r.status === 200) return { session: s, username, user: r.json?.data?.user };
  }
  throw new Error("ورود ناموفق: هیچ‌یک از نام‌های کاربری در دسترس نبود");
}

// ---------------------------------------------------------------------------
// ۰) آماده‌سازی
// ---------------------------------------------------------------------------
section("۰) ورود و کشف دادهٔ مرجع");

const { session, username, user } = await loginAny(["maha", "rahimi", "karimi", "mohammadi"]);
check("ورود موفق", Boolean(user?.id), `user=${username} role=${user?.userRole}`);

const usersRes = await session.req("/api/users");
const users = usersRes.json?.data?.users ?? [];
check("دریافت فهرست کاربران", users.length >= 1, `count=${users.length}`);

const locRes = await session.req("/api/locations");
const locations = locRes.json?.data?.locations ?? [];
check("دریافت فهرست مکان‌ها", Array.isArray(locations), `count=${locations.length}`);

const misRes = await session.req("/api/missions");
const missions = misRes.json?.data?.missions ?? [];
check("دریافت فهرست ماموریت‌ها", Array.isArray(missions), `count=${missions.length}`);

const owner = users[0]?.id;
// این سه نفر پس از `ensureUsers()` از فهرست کامل بازنشانی می‌شوند تا آزمون
// روی دیتابیس تازهٔ پروداکشن (که فقط کاربر ادمین را دارد) هم معتبر بماند.
let p1 = users[1]?.id ?? owner;
let p2 = users[2]?.id ?? owner;
let p3 = users[3]?.id ?? p1;
const locName = locations[0]?.name ?? "اتاق جلسات";
const missionId = missions[0]?.id ?? null;

const d0 = dateToKey(new Date());
const d1 = addDaysKey(d0, 1);
const d30 = addDaysKey(d0, 30);
const tempMissionIds = [];

// برای آزمون هر سه وضعیت حاضر، حداقل به سه کاربر متمایز نیاز داریم؛
// در صورت کمبود، دو کاربر موقت می‌سازیم و در پایان حذف می‌کنیم.
const tempUserIds = [];
async function ensureUsers() {
  let ids = users.map((u) => u.id);
  let n = 1;
  while (ids.length < 4) {
    const username = `test_${Date.now().toString(36)}_${n}`;
    const phone = `0999${String(Date.now()).slice(-7)}`.slice(0, 11);
    const res = await session.req("/api/users", "POST", {
      name: `کاربر آزمایشی ${n}`,
      roleTitle: "کارشناس",
      userRole: "expert",
      username,
      phone,
      color: "#4f6ef7",
      password: "1234",
    });
    const id = res.json?.data?.user?.id;
    if (res.status === 201 && id) {
      tempUserIds.push(id);
      ids.push(id);
    } else {
      break;
    }
    n += 1;
  }
  return ids;
}
const allUserIds = await ensureUsers();
// پس از تضمین وجود کاربران، همکاران آزمون را از فهرست کامل انتخاب می‌کنیم
// (وگرنه روی دیتابیس تازه‌seed‌شده، p1 و p2 با owner یکی می‌شدند و آزمون
// «دو مالک تقویم» با کاربر تکراری شکست می‌خورد).
p1 = allUserIds[1] ?? p1;
p2 = allUserIds[2] ?? p2;
p3 = allUserIds[3] ?? allUserIds[2] ?? p3;
const u1 = allUserIds[0];
const u2 = allUserIds[1] ?? u1;
const u3 = allUserIds[2] ?? u2;
check("کاربران کافی برای آزمون حاضرین", new Set([u1, u2, u3]).size === 3, `users=${allUserIds.length} temp=${tempUserIds.length}`);

// اگر ماموریتی موجود نبود، یکی می‌سازیم تا گزینهٔ «پیوند به ماموریت» آزمون شود
let missionForTest = missionId;
if (!missionForTest) {
  const mr = await session.req("/api/missions", "POST", {
    title: "[تست] ماموریت آزمون",
    destination: "تهران",
    startDate: d1,
    endDate: addDaysKey(d1, 2),
    note: "",
  });
  const mid = mr.json?.data?.mission?.id;
  if (mr.status === 201 && mid) {
    missionForTest = mid;
    tempMissionIds.push(mid);
  }
  check("ساخت ماموریت موقت برای آزمون پیوند", Boolean(missionForTest), `status=${mr.status}`);
}

async function post(body) {
  const res = await session.req("/api/meetings", "POST", body);
  if (res.status === 201 && res.json?.data?.meeting?.id) createdIds.push(res.json.data.meeting.id);
  return res;
}

function base(over = {}) {
  return {
    title: "[تست] رویداد",
    date: d0,
    start: 540,
    end: 600,
    type: "internal_deputy",
    location: locName,
    note: "",
    owners: [owner],
    participants: [],
    required: [],
    ...over,
  };
}

// ---------------------------------------------------------------------------
// ۱) همهٔ ۹ نوع رویداد (دسته × دامنه)
// ---------------------------------------------------------------------------
section("۱) همهٔ ۹ نوع رویداد (دسته × دامنه)");

const typeCases = [
  { label: "تدریس درون‌سازمانی", type: "internal_teaching", extra: { term: "۱۴۰۴-۲", courseName: "ریاضی ۲", className: "دهم ریاضی", sessionNumber: 3 } },
  { label: "تدریس برون‌سازمانی", type: "external_teaching", extra: { term: "۱۴۰۴-۱", courseName: "فیزیک", className: "یازدهم تجربی", sessionNumber: 1 } },
  { label: "تحصیل/بازدید درون‌سازمانی", type: "internal_training", extra: {} },
  { label: "تحصیل/بازدید برون‌سازمانی", type: "external_training", extra: {} },
  { label: "جلسهٔ درون‌معاونتی", type: "internal_deputy", extra: {} },
  { label: "جلسهٔ برون‌معاونتی", type: "internal_external_deputy", extra: {} },
  { label: "جلسهٔ ریاست", type: "internal_presidency", extra: {} },
  { label: "ملاقات ارباب‌رجوع درون‌سازمانی", type: "internal_applicant", extra: {} },
  { label: "ملاقات ارباب‌رجوع برون‌سازمانی", type: "external_applicant", extra: {} },
];

for (const c of typeCases) {
  const res = await post(base({ title: `[تست] ${c.label}`, type: c.type, date: d1, ...c.extra }));
  const m = res.json?.data?.meeting;
  const extrasOk =
    c.extra.term === undefined ||
    (m?.term === c.extra.term &&
      m?.courseName === c.extra.courseName &&
      m?.className === c.extra.className &&
      m?.sessionNumber === c.extra.sessionNumber);
  check(
    `ثبت «${c.label}»`,
    res.status === 201 && m?.type === c.type && extrasOk,
    `status=${res.status} type=${m?.type ?? "-"}${c.extra.term ? ` term=${m?.term} course=${m?.courseName} class=${m?.className} session=${m?.sessionNumber}` : ""}`,
  );
}

// ---------------------------------------------------------------------------
// ۲) مدت‌های زمانی (چیپ‌های مدت)
// ---------------------------------------------------------------------------
section("۲) همهٔ مدت‌های زمانی");

for (const dur of [30, 45, 60, 90, 120]) {
  const res = await post(base({ title: `[تست] مدت ${dur}`, start: 600, end: 600 + dur }));
  const m = res.json?.data?.meeting;
  check(`مدت ${dur} دقیقه`, res.status === 201 && m?.end - m?.start === dur, `status=${res.status} span=${m ? m.end - m.start : "-"}`);
}

// ---------------------------------------------------------------------------
// ۳) حاضرین: همهٔ وضعیت‌ها + حضور اجباری
// ---------------------------------------------------------------------------
section("۳) حاضرین، وضعیت‌ها و حضور اجباری");

{
  const res = await post(
    base({
      title: "[تست] حاضرین با همهٔ وضعیت‌ها",
      participants: [
        { userId: u1, status: "accepted" },
        { userId: u2, status: "pending" },
        { userId: u3, status: "declined" },
      ],
      required: [u2, u3],
    }),
  );
  const m = res.json?.data?.meeting;
  const statuses = new Set((m?.participants ?? []).map((p) => p.status));
  check(
    "ثبت حاضرین با سه وضعیت (accepted/pending/declined)",
    res.status === 201 && statuses.has("accepted") && statuses.has("pending") && statuses.has("declined"),
    `status=${res.status} participants=${m?.participants?.length ?? 0}`,
  );
  check(
    "حضور اجباری ذخیره می‌شود",
    (m?.requiredParticipants?.length ?? 0) === 2,
    `required=${m?.requiredParticipants?.length ?? 0}`,
  );
}

// ---------------------------------------------------------------------------
// ۴) چند مالک تقویم
// ---------------------------------------------------------------------------
section("۴) چند مالک تقویم");

{
  const res = await post(base({ title: "[تست] دو مالک تقویم", owners: [owner, p1] }));
  const m = res.json?.data?.meeting;
  check("ثبت با دو مالک", res.status === 201 && (m?.owners?.length ?? 0) === 2, `owners=${m?.owners?.length ?? 0}`);
}

// ---------------------------------------------------------------------------
// ۵) مکان: مرجع و متن آزاد
// ---------------------------------------------------------------------------
section("۵) محل برگزاری");

if (locations[0]) {
  const res = await post(base({ title: "[تست] مکان از فهرست مرجع", location: locations[0].name }));
  check("ثبت با مکان از فهرست مرجع", res.status === 201, `status=${res.status}`);
}
{
  const res = await post(base({ title: "[تست] مکان متن آزاد", location: "سالن اجتماعات موقت" }));
  const m = res.json?.data?.meeting;
  check("ثبت با مکان متن آزاد", res.status === 201 && m?.location === "سالن اجتماعات موقت", `loc=${m?.location ?? "-"}`);
}

// ---------------------------------------------------------------------------
// ۶) ماموریت مرتبط
// ---------------------------------------------------------------------------
section("۶) پیوند به ماموریت");

if (missionForTest) {
  const res = await post(base({ title: "[تست] رویداد پیوندخورده به ماموریت", missionId: missionForTest }));
  const m = res.json?.data?.meeting;
  check("ثبت با پیوند ماموریت", res.status === 201 && m?.missionId === missionForTest, `missionId=${m?.missionId ?? "-"}`);
} else {
  console.log("  – ماموریتی موجود نبود؛ این حالت رد شد");
}

// ---------------------------------------------------------------------------
// ۷) تکرار: هفتگی و ماهانه
// ---------------------------------------------------------------------------
section("۷) جلسهٔ تکرارشونده");

{
  const res = await post(
    base({
      title: "[تست] تکرار هفتگی",
      recurrence: { pattern: "weekly", daysOfWeek: [0, 2, 4], endDate: d30 },
    }),
  );
  const m = res.json?.data?.meeting;
  check(
    "تکرار هفتگی (روزهای هفته + تاریخ پایان)",
    res.status === 201 && m?.recurring?.pattern === "weekly" && (m?.recurring?.daysOfWeek?.length ?? 0) === 3,
    `pattern=${m?.recurring?.pattern ?? "-"} days=${m?.recurring?.daysOfWeek?.join(",") ?? "-"}`,
  );
}
{
  const res = await post(
    base({
      title: "[تست] تکرار ماهانه",
      recurrence: { pattern: "monthly", dayOfMonth: 15, occurrences: 6 },
    }),
  );
  const m = res.json?.data?.meeting;
  check(
    "تکرار ماهانه (روز ماه + تعداد تکرار)",
    res.status === 201 && m?.recurring?.pattern === "monthly" && m?.recurring?.dayOfMonth === 15 && m?.recurring?.occurrences === 6,
    `pattern=${m?.recurring?.pattern ?? "-"} day=${m?.recurring?.dayOfMonth ?? "-"} occ=${m?.recurring?.occurrences ?? "-"}`,
  );
}

// ---------------------------------------------------------------------------
// ۸) یادداشت محرمانه
// ---------------------------------------------------------------------------
section("۸) یادداشت محرمانه");

{
  const note = "هماهنگی پیش از جلسه با دفتر معاون — محرمانه";
  const res = await post(base({ title: "[تست] یادداشت محرمانه", note }));
  const m = res.json?.data?.meeting;
  check("ثبت یادداشت محرمانه", res.status === 201 && m?.note === note, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// ۹) کمینهٔ ورودی‌های لازم (بدون هیچ گزینهٔ اختیاری)
// ---------------------------------------------------------------------------
section("۹) کمینهٔ ورودی‌ها");

{
  const res = await post({
    title: "[تست] کمینه",
    date: d0,
    start: 480,
    end: 510,
    type: "internal_deputy",
    location: locName,
    owners: [owner],
  });
  check("ثبت با کمترین فیلد لازم", res.status === 201, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// ۱۰) حالت‌های نامعتبر (باید ۴۰۰ بگیرند)
// ---------------------------------------------------------------------------
section("۱۰) حالت‌های نامعتبر (انتظار ۴۰۰)");

const invalidCases = [
  { label: "عنوان خالی", body: base({ title: "" }) },
  { label: "عنوان تک‌حرفی", body: base({ title: "ا" }) },
  { label: "پایان برابر شروع", body: base({ start: 600, end: 600 }) },
  { label: "پایان پیش از شروع", body: base({ start: 700, end: 600 }) },
  { label: "نوع نامعتبر", body: base({ type: "weird_type" }) },
  { label: "مکان خالی", body: base({ location: "" }) },
  { label: "بدون مالک تقویم", body: base({ owners: [] }) },
  { label: "قالب تاریخ نامعتبر", body: base({ date: "1405/08/08" }) },
  { label: "دقیقهٔ شروع خارج از بازه", body: base({ start: 1440, end: 1500 }) },
  { label: "وضعیت نامعتبر حاضر", body: base({ participants: [{ userId: p1, status: "maybe" }] }) },
];

for (const c of invalidCases) {
  const res = await session.req("/api/meetings", "POST", c.body);
  check(`${c.label} → ۴۰۰`, res.status === 400, `status=${res.status} msg=${res.json?.error ?? "-"}`);
}

// ---------------------------------------------------------------------------
// ۱۱) دسترسی بدون ورود
// ---------------------------------------------------------------------------
section("۱۱) کنترل دسترسی");

{
  const anon = new Session();
  const res = await anon.req("/api/meetings", "POST", base({ title: "[تست] ناشناس" }));
  check("ثبت بدون ورود → ۴۰۱", res.status === 401, `status=${res.status}`);
}

// ---------------------------------------------------------------------------
// ۱۲) بازخوانی از تقویم
// ---------------------------------------------------------------------------
section("۱۲) بازخوانی رویدادهای ثبت‌شده");

{
  const res = await session.req(`/api/meetings?from=${d0}&to=${d30}`);
  const list = res.json?.data?.meetings ?? [];
  const found = list.filter((m) => createdIds.includes(m.id));
  check(
    "همهٔ رویدادهای آزمایشی در فهرست تقویم دیده می‌شوند",
    found.length === createdIds.length,
    `created=${createdIds.length} found=${found.length}`,
  );
}

// ---------------------------------------------------------------------------
// پاک‌سازی: حذف فیزیکی رکوردهای آزمایشی (Cascade)
// ---------------------------------------------------------------------------
section("۱۳) پاک‌سازی رکوردهای آزمایشی");

{
  const del = await prisma.meeting.deleteMany({ where: { id: { in: createdIds } } });
  const remain = await prisma.meeting.count({ where: { id: { in: createdIds } } });
  check("حذف همهٔ رکوردهای آزمایشی", remain === 0, `deleted=${del.count} remain=${remain}`);
  if (tempUserIds.length) {
    const du = await prisma.user.deleteMany({ where: { id: { in: tempUserIds } } });
    check("حذف کاربران موقت", du.count === tempUserIds.length, `deleted=${du.count}`);
  }
  if (tempMissionIds.length) {
    const dm = await prisma.mission.deleteMany({ where: { id: { in: tempMissionIds } } });
    check("حذف ماموریت موقت", dm.count === tempMissionIds.length, `deleted=${dm.count}`);
  }
}

await prisma.$disconnect();

console.log(`\n────────\nموفق: ${pass}   ناموفق: ${fail}   رویداد ثبت‌شده: ${createdIds.length}`);
process.exit(fail === 0 ? 0 : 1);
