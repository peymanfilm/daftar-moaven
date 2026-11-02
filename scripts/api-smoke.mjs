// آزمون دودی API — زنجیرهٔ ورود، کنترل نقش و چرخهٔ تکلیف
// اجرا:  node scripts/api-smoke.mjs  [baseUrl]
// پیش‌نیاز: سرور dev بالا باشد (پیش‌فرض http://localhost:3000 — همان `npm run dev`)
// و دیتابیس با کاربران دمو seed شده باشد:  npm run db:seed:demo

const BASE = process.argv[2] ?? process.env.TEST_BASE_URL ?? "http://localhost:3000";

/** نشست سبک با کوکی‌جار دستی (بدون وابستگی خارجی) */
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

/** ورود با نام کاربری و رمز عبور سازمانی */
async function login(username, password = "1234") {
  const s = new Session();
  const verify = await s.req("/api/auth/verify", "POST", { username, password });
  if (verify.status !== 200) throw new Error(`ورود ناموفق: ${verify.text}`);
  return s;
}

let pass = 0;
let fail = 0;

function check(label, ok, detail = "") {
  if (ok) {
    pass += 1;
    console.log(`  ✔ ${label}${detail ? ` — ${detail}` : ""}`);
  } else {
    fail += 1;
    console.log(`  ✖ ${label}${detail ? ` — ${detail}` : ""}`);
  }
}

console.log("=== ۱) دسترسی بدون ورود ===");
const anon = new Session();
const anonRes = await anon.req("/api/meetings");
check("GET /api/meetings بدون ورود → 401", anonRes.status === 401, `status=${anonRes.status}`);

console.log("\n=== ۲) ورود سه نقش ===");
const boss = await login("abedinejad");
const dg = await login("abedi");
const exp = await login("kaydian");
const me = await boss.req("/api/auth/me");
check("GET /api/auth/me", me.json?.data?.user?.userRole === "boss", `role=${me.json?.data?.user?.userRole}`);

// --- دادهٔ آزمون: تکلیف موقت (چون seed فقط کاربر می‌سازد) ---
const usr = await boss.req("/api/users");
// مجری همان کاربری است که با نام karimi وارد شده
const dirUser = usr.json?.data?.users?.find((u) => u.username === "abedi") ?? usr.json?.data?.users?.[0];
const createdAsg = await boss.req("/api/assignments", "POST", {
  docType: "note",
  letterNo: "SMOKE-LC-1",
  regDate: "1405-08-11",
  title: "تکلیف چرخهٔ آزمون دودی",
  mainDgId: dirUser.id,
  cc: [],
  importance: "normal",
  deadlineDate: "1405-08-20",
  deadlineMin: 720,
  expectedAction: "اقدام آزمون",
});
const as1 = createdAsg.json?.data?.assignment?.id;

console.log("\n=== ۳) کنترل نقش ===");
const expProgress = await exp.req(`/api/assignments/${as1}/progress`, "POST", {
  progress: 50,
  lastAction: "تست کارشناس",
});
check("کارشناس نمی‌تواند پیشرفت ثبت کند → 403", expProgress.status === 403, `status=${expProgress.status}`);

const dgProgress = await dg.req(`/api/assignments/${as1}/progress`, "POST", {
  progress: 100,
  lastAction: "اقدام انجام شد",
});
check("مجری می‌تواند پیشرفت ۱۰۰٪ ثبت کند", dgProgress.status === 200, `status=${dgProgress.json?.data?.assignment?.status}`);

console.log("\n=== ۴) چرخهٔ اختتام ===");
const expClose = await exp.req(`/api/assignments/${as1}/closure`, "PATCH", { approve: true });
check("کارشناس نمی‌تواند اختتام را تایید کند → 403", expClose.status === 403, `status=${expClose.status}`);

const bossClose = await boss.req(`/api/assignments/${as1}/closure`, "PATCH", { approve: true });
check(
  "رئیس اختتام را تایید می‌کند (بایگانی)",
  bossClose.status === 200 && bossClose.json?.data?.assignment?.status === "archived",
  `status=${bossClose.json?.data?.assignment?.status} delayDays=${bossClose.json?.data?.assignment?.delayDays}`,
);

const reopened = await boss.req(`/api/assignments/${as1}/reopen`, "POST");
check("بازگشایی تکلیف", reopened.json?.data?.assignment?.status === "active");

console.log("\n=== ۵) تاریخچهٔ رویدادها ===");
const detail = await boss.req(`/api/assignments/${as1}`);
const actions = detail.json?.data?.events?.map((e) => e.action) ?? [];
check("رویدادها ثبت شده‌اند", actions.includes("approve_closure") && actions.includes("reopen"), actions.join(","));
check("نام actor در رویداد هست", Boolean(detail.json?.data?.events?.[0]?.actorName));

console.log("\n=== ۶) اعلان‌ها ===");
const notifs = await boss.req("/api/notifs");
check("اعلان اختتام ثبت شده", (notifs.json?.data?.notifs?.length ?? 0) > 0, `count=${notifs.json?.data?.notifs?.length}`);

const marked = await boss.req("/api/notifs/read", "POST", { all: true });
check("علامت‌زدن همه به‌عنوان خوانده‌شده", marked.status === 200, `marked=${marked.json?.data?.marked}`);

console.log("\n=== ۷) تنظیمات ===");
const st = await boss.req("/api/settings");
check("خواندن تنظیمات", st.json?.data?.settings?.workStart === 480, JSON.stringify(st.json?.data?.settings?.workDays));
const stPatch = await exp.req("/api/settings", "PATCH", { specialAlert: false });
check("کارشناس نمی‌تواند تنظیمات را تغییر دهد → 403", stPatch.status === 403, `status=${stPatch.status}`);
const stOk = await boss.req("/api/settings", "PATCH", { specialAlert: false });
check("رئیس تنظیمات را تغییر می‌دهد", stOk.json?.data?.settings?.specialAlert === false);

console.log("\n=== ۸) کاربران ===");
const ub = await boss.req("/api/users");
const ue = await exp.req("/api/users");
check("رئیس شمارهٔ همراه را می‌بیند", Boolean(ub.json?.data?.users?.[0]?.phone));
check("کارشناس شمارهٔ همراه را نمی‌بیند", ub.json?.data?.users?.length === ue.json?.data?.users?.length && !ue.json?.data?.users?.[0]?.phone);

console.log("\n=== ۹) جلسات ===");
let meetings = await boss.req("/api/meetings");
// محیط آزمون ممکن است هیچ جلسه‌ای نداشته باشد (seed فقط کاربر می‌سازد)؛
// در این حالت یک جلسهٔ موقت می‌سازیم تا چرخهٔ جلسات واقعاً آزمون شود.
if ((meetings.json?.data?.meetings?.length ?? 0) === 0) {
  const us = await boss.req("/api/users");
  const dir = us.json?.data?.users?.find((u) => u.userRole === "director") ?? us.json?.data?.users?.[0];
  await boss.req("/api/meetings", "POST", {
    title: "جلسهٔ آزمون دودی",
    date: "1405-08-11",
    start: 600,
    end: 660,
    type: "internal_deputy",
    location: "سالن کنفرانس",
    note: "",
    owners: [dir.id],
    participants: [],
    required: [],
  });
  meetings = await boss.req("/api/meetings");
}
check("فهرست جلسات", (meetings.json?.data?.meetings?.length ?? 0) > 0, `count=${meetings.json?.data?.meetings?.length}`);
const m1 = meetings.json.data.meetings[0];
check("تاریخ به شمسی برگشته", /^\d{4}-\d{2}-\d{2}$/.test(m1.dateKey), m1.dateKey);

const cancelled = await boss.req(`/api/meetings/${m1.id}`, "DELETE", { reason: "تست لغو" });
check("لغو جلسه → status=cancelled", cancelled.json?.data?.meeting?.status === "cancelled");
const restored = await boss.req(`/api/meetings/${m1.id}/restore`, "POST");
check("احیای جلسه", restored.json?.data?.meeting?.status === "scheduled");

console.log("\n=== ۱۰) رازداری یادداشت محرمانهٔ جلسه ===");
// یادداشت جلسه «محرمانهٔ مسئول دفتر» است: رئیس/دفتر می‌بینند، بقیه خالی می‌گیرند
let noteMeeting = meetings.json.data.meetings.find((m) => m.note && m.note.length > 0);
if (!noteMeeting) {
  // جلسهٔ آزمون بدون یادداشت است؛ یادداشت محرمانه می‌گذاریم تا آزمون واقعی اجرا شود
  await boss.req(`/api/meetings/${m1.id}`, "PATCH", { note: "یادداشت محرمانهٔ آزمون" });
  const re = await boss.req(`/api/meetings/${m1.id}`);
  if (re.json?.data?.meeting?.note) noteMeeting = re.json.data.meeting;
}
if (noteMeeting) {
  const bossView = await boss.req(`/api/meetings/${noteMeeting.id}`);
  const dgView = await dg.req(`/api/meetings/${noteMeeting.id}`);
  check(
    "رئیس یادداشت محرمانه را می‌بیند",
    typeof bossView.json?.data?.meeting?.note === "string" && bossView.json.data.meeting.note.length > 0,
    `len=${bossView.json?.data?.meeting?.note?.length ?? 0}`,
  );
  check(
    "مدیرکل یادداشت محرمانه را نمی‌بیند → رشتهٔ خالی",
    dgView.json?.data?.meeting?.note === "",
    `note=${JSON.stringify(dgView.json?.data?.meeting?.note)}`,
  );
  // مدیرکل با PATCH نباید بتواند یادداشت محرمانه را بازنویسی کند
  const dgWrite = await dg.req(`/api/meetings/${noteMeeting.id}`, "PATCH", { note: "تلاش دستکاری" });
  // از مرحلهٔ نقش‌محور: مدیرکل اصلاً مجاز به ویرایش جلسهٔ ثبت‌شده توسط دفتر نیست
  check("مدیرکل جلسهٔ دفتر را ویرایش نمی‌کند → 403", dgWrite.status === 403, `status=${dgWrite.status}`);
} else {
  check("جلسهٔ دارای یادداشت محرمانه یافت شد", false, "برای آزمون رازداری داده لازم است");
}

console.log("\n=== ۱۱) کنترل دسترسی ویرایش تکلیف ===");
// شناسهٔ تکلیف از API گرفته می‌شود (نه شناسهٔ ثابت قدیمی)؛ در نبود داده، یکی ساخته می‌شود
let assignmentsList = (await boss.req("/api/assignments")).json?.data?.assignments ?? [];
if (assignmentsList.length === 0) {
  const us = await boss.req("/api/users");
  const dir = us.json?.data?.users?.find((u) => u.userRole === "director") ?? us.json?.data?.users?.[0];
  await boss.req("/api/assignments", "POST", {
    docType: "note",
    letterNo: "SMOKE-1",
    regDate: "1405-08-11",
    title: "تکلیف آزمون دودی",
    mainDgId: dir.id,
    cc: [],
    importance: "normal",
    deadlineDate: "1405-08-20",
    deadlineMin: 720,
    expectedAction: "اقدام آزمون",
  });
  assignmentsList = (await boss.req("/api/assignments")).json?.data?.assignments ?? [];
}
const asg = assignmentsList[0];
const asBefore = await boss.req(`/api/assignments/${asg.id}`);
const originalTitle = asBefore.json?.data?.assignment?.title;
const dgPatch = await dg.req(`/api/assignments/${asg.id}`, "PATCH", { title: "تلاش دستکاری توسط مدیرکل" });
check("مدیرکل نمی‌تواند فیلدهای تکلیف را ویرایش کند → 403", dgPatch.status === 403, `status=${dgPatch.status}`);
const bossPatch = await boss.req(`/api/assignments/${asg.id}`, "PATCH", { title: "ویرایش مجاز توسط دفتر" });
check("رئیس می‌تواند تکلیف را ویرایش کند → 200", bossPatch.status === 200, `status=${bossPatch.status}`);
if (originalTitle) await boss.req(`/api/assignments/${asg.id}`, "PATCH", { title: originalTitle });

console.log("\n=== ۱۲) خروج ===");
await boss.req("/api/auth/logout", "POST");
const afterLogout = await boss.req("/api/auth/me");
check("پس از خروج، me خالی است", afterLogout.json?.data?.user === null);

console.log(`\n────────\nموفق: ${pass}   ناموفق: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
