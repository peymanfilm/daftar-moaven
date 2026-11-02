// آزمون قرارداد کلاینت↔سرور — همان درخواست‌هایی که کلاینت پس از ورود می‌فرستد
//
// هدف: تضمین اینکه نگاشت `src/lib/endpoints.ts` با validatorهای سرور هم‌خوان است
// و چرخهٔ bootstrap (me → refresh) بدون خطا اجرا می‌شود.
//
// اجرا: node scripts/client-contract.mjs [baseUrl]

const BASE = process.argv[2] ?? process.env.TEST_BASE_URL ?? "http://localhost:3000";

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

const TODAY = process.env.TEST_DATE_KEY ?? "1405-07-29";

// ۱) ورود با رمز عبور سازمانی — مسیر اصلی LoginScreen
const s = new Session();
const loginRes = await s.req("/api/auth/verify", "POST", {
  username: "abedinejad",
  password: "1234",
});
check("ورود با نام کاربری و رمز عبور", loginRes.status === 200, `status=${loginRes.status}`);

// ۲) bootstrap کلاینت: fetchMe
const meRes = await s.req("/api/auth/me");
check(
  "GET /api/auth/me → user",
  meRes.json?.data?.user?.userRole === "boss",
  `role=${meRes.json?.data?.user?.userRole}`,
);

// ۳) refresh کلاینت: شش درخواست هم‌زمان (Promise.all در store)
const paths = ["/api/meetings", "/api/assignments", "/api/missions", "/api/notifs", "/api/settings", "/api/users"];
const results = await Promise.all(paths.map((p) => s.req(p)));
for (let i = 0; i < paths.length; i += 1) {
  check(`GET ${paths[i]}`, results[i].status === 200 && results[i].json?.ok === true, `status=${results[i].status}`);
}

// ۴) فهرست کاربران: باید id/name/roleTitle/color/userRole داشته باشد (نگاشت toPerson)
const users = results[5].json?.data?.users ?? [];
const sample = users[0] ?? {};

// شناسه‌های واقعی برای بدنهٔ آزمون (به‌جای شناسه‌های ثابت قدیمی)
const idOf = (u) => users.find((x) => x.username === u)?.id;
const BOSS_ID = idOf("abedinejad") ?? users.find((x) => x.userRole === "boss")?.id ?? sample.id;
const DG_ID = idOf("abedi") ?? users.find((x) => x.userRole === "director")?.id ?? sample.id;
const EXP_ID = idOf("kaydian") ?? users.find((x) => x.userRole === "expert")?.id ?? sample.id;
const RZ_ID = idOf("salmani") ?? DG_ID;
check(
  "شکل کاربر برای toPerson کامل است",
  Boolean(sample.id && sample.name && sample.roleTitle && sample.color && sample.userRole),
  Object.keys(sample).join(","),
);

// ۵) ساخت جلسه — بدنهٔ meetingPayload() کلاینت
const meetingBody = {
  title: "آزمون قرارداد کلاینت",
  date: TODAY,
  start: 960,
  end: 1020,
  type: "internal_deputy",
  location: "اتاق جلسات اختصاصی معاونت",
  bufferBefore: 15,
  bufferAfter: 0,
  note: "",
  owners: [BOSS_ID],
  participants: [
    { userId: BOSS_ID, status: "pending" },
    { userId: DG_ID, status: "pending" },
    { userId: EXP_ID, status: "accepted" },
    { userId: RZ_ID, status: "pending" },
  ],
  checklist: [{ text: "آزمون آیتم", isDone: false }],
  required: [],
  recurrence: null,
};
const createMeeting = await s.req("/api/meetings", "POST", meetingBody);
check("POST /api/meetings با بدنهٔ کلاینت", createMeeting.status === 201, `status=${createMeeting.status} ${createMeeting.json?.error ?? ""}`);
const meetingId = createMeeting.json?.data?.meeting?.id;

// ۶) PATCH جلسه — ویرایش عنوان
if (meetingId) {
  const patchMeeting = await s.req(`/api/meetings/${meetingId}`, "PATCH", { title: "آزمون قرارداد — ویرایش‌شده" });
  check("PATCH /api/meetings/:id", patchMeeting.status === 200, `status=${patchMeeting.status}`);

  // ۷) آیتم چک‌لیست — این قابلیت در پروژه حذف شده و مسیر باید ۴۱۰ برگرداند
  const clPost = await s.req(`/api/meetings/${meetingId}/checklist`, "POST", { text: "آزمون آیتم" });
  const clPatch = await s.req(`/api/meetings/${meetingId}/checklist`, "PATCH", { itemId: "x", isDone: true });
  check(
    "چک‌لیست حذف شده → ۴۱۰",
    clPost.status === 410 && clPatch.status === 410,
    `post=${clPost.status} patch=${clPatch.status}`,
  );

  // ۸) پاسخ به دعوت — respondToMeeting (فقط شرکت‌کنندهٔ همان جلسه مجاز است)
  //     `ali` در بدنهٔ بالا شرکت‌کنندهٔ accepted است؛ پس با نشست او پاسخ می‌دهیم.
  const ali = new Session();
  await ali.req("/api/auth/verify", "POST", { username: "salmani", password: "1234" });
  const respond = await ali.req(`/api/meetings/${meetingId}/response`, "POST", { status: "declined" });
  check(
    "POST /response با {status} (نشست شرکت‌کننده)",
    respond.status === 200,
    `status=${respond.status} ${respond.json?.error ?? ""}`,
  );

  // ۹) لغو + احیا
  const cancel = await s.req(`/api/meetings/${meetingId}`, "DELETE", { reason: "آزمون" });
  check("DELETE /api/meetings/:id با {reason}", cancel.status === 200, `status=${cancel.status}`);
  const restore = await s.req(`/api/meetings/${meetingId}/restore`, "POST");
  check("POST /restore", restore.status === 200, `status=${restore.status}`);
}

// ۱۰) ساخت تکلیف — بدنهٔ createAssignment() کلاینت
const assignmentBody = {
  docType: "note",
  letterNo: "۱۲۳/آزمون",
  regDate: TODAY,
  title: "آزمون قرارداد — تکلیف",
  mainDgId: DG_ID,
  cc: [EXP_ID],
  importance: "normal",
  deadlineDate: TODAY,
  deadlineMin: 720,
  expectedAction: "بررسی و اعلام نتیجه",
  followUpDate: TODAY,
  followUpLabel: "پاسخ تا ۱۴۰۵-۰۷-۲۹",
  docContext: "آزمون",
};
const createAssignment = await s.req("/api/assignments", "POST", assignmentBody);
check(
  "POST /api/assignments با بدنهٔ کلاینت",
  createAssignment.status === 201,
  `status=${createAssignment.status} ${createAssignment.json?.error ?? ""}`,
);
const assignmentId = createAssignment.json?.data?.assignment?.id;

// ۱۱) ماموریت — createMission() کلاینت
const missionBody = {
  title: "آزمون قرارداد — ماموریت",
  destination: "اردبیل",
  startDate: TODAY,
  endDate: TODAY,
  note: "",
};
const createMission = await s.req("/api/missions", "POST", missionBody);
check("POST /api/missions با بدنهٔ کلاینت", createMission.status === 201, `status=${createMission.status} ${createMission.json?.error ?? ""}`);
const missionId = createMission.json?.data?.mission?.id;

// ۱۲) پیوند تکلیف به ماموریت — linkAssignmentMission
if (assignmentId && missionId) {
  const link = await s.req(`/api/assignments/${assignmentId}/mission`, "PATCH", { missionId });
  check("PATCH /assignments/:id/mission با {missionId}", link.status === 200, `status=${link.status}`);
}

// ۱۳) تنظیمات — patchSettings() کلاینت
const patchSettings = await s.req("/api/settings", "PATCH", { theme: "dark", autoSync: true });
check("PATCH /api/settings با بدنهٔ کلاینت", patchSettings.status === 200, `status=${patchSettings.status}`);

// ۱۴) اعلان‌ها — markAllNotifsRead()
const markAll = await s.req("/api/notifs/read", "POST", { all: true });
check("POST /api/notifs/read با {all:true}", markAll.status === 200, `status=${markAll.status}`);

// ۱۵) پاک‌سازی دادهٔ آزمون — تا دیتابیس دمو کثیف نشود
//     • ماموریت: حذف فیزیکی (پیوندها SetNull می‌شوند)
//     • جلسه: لغو نرم (سرور حذف فیزیکی ندارد) → از فهرست‌ها کنار می‌رود
//     • تکلیف: خاتمه (سرور حذف ندارد؛ به بایگانی می‌رود، نه کارتابل فعال)
if (missionId) await s.req(`/api/missions/${missionId}`, "DELETE");
if (meetingId) await s.req(`/api/meetings/${meetingId}`, "DELETE", { reason: "پاک‌سازی آزمون قرارداد" });
if (assignmentId) {
  await s.req(`/api/assignments/${assignmentId}/terminate`, "POST");
}
console.log("\n(دادهٔ آزمون پاک‌سازی شد: ماموریت حذف، جلسه لغو، تکلیف خاتمه)");

console.log("\n────────");
console.log(`موفق: ${pass}   ناموفق: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
